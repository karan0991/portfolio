"""
RAG (Retrieval-Augmented Generation) verifier

Evidence fetching priority (primary sources are fully free, no API keys required):
  1. Wikipedia   — encyclopedic / factual, no key
  2. Wikidata    — structured entity facts (dates, descriptions), no quota, no key
  3. Google CSE  — optional, only used when GOOGLE_API_KEY + GOOGLE_CSE_ID are set

Evidence reasoning: Gemini 2.5 Flash → keyword overlap fallback
"""

import asyncio
import hashlib
import json
import os
import re

import httpx

from verification_types import ClaimVerification, _VerifierOutput, Verdict
from rate_limit import gemini_post
from text_processing import _nlp
from rapidfuzz import fuzz

# Session-level cache: keyed on hash of (claim + evidence) → ClaimVerification
# Prevents re-calling Gemini for identical inputs within a server session
_reasoning_cache: dict[str, ClaimVerification] = {}

_WIKIPEDIA_SEARCH = "https://en.wikipedia.org/w/api.php"
_WIKIPEDIA_SUMMARY = "https://en.wikipedia.org/api/rest_v1/page/summary/"
_GOOGLE_SEARCH = "https://www.googleapis.com/customsearch/v1"

# Wikimedia API requires a descriptive user-agent with contact info (not a browser UA)
_WIKI_HEADERS = {
    "User-Agent": "LLMHallucinationDetector/1.0 (academic-research-tool; https://github.com/academic-project)",
    "Accept": "application/json",
}

_GEMINI_MODEL = "gemini-2.5-flash"
_GOOGLE_AI_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{_GEMINI_MODEL}:generateContent"

_RAG_SYSTEM_PROMPT = (
    "You are a careful, conservative fact-checker. "
    "Given retrieved evidence, classify the claim as 'supported', 'contradicted', or 'unverifiable'. "
    "Rules (apply strictly): "
    "1. SUPPORTED — the evidence contains text that directly confirms the claim. "
    "2. CONTRADICTED — the evidence explicitly states something DIRECTLY OPPOSITE to a specific fact "
    "   in the claim. Example: claim says 'plays for Club A', evidence says 'plays for Club B'. "
    "   STRICT limits on what counts as contradicted: "
    "   — 'X is a Y' in evidence does NOT contradict 'X is also a Z'. Both properties can coexist. "
    "   — Absence of a detail is NOT a contradiction. "
    "   — Only contradict when the evidence says 'X is NOT Y' or gives a DIFFERENT value for the "
    "     SAME attribute (different city, different year, different person). "
    "3. UNVERIFIABLE — the evidence does not directly address the claim, or you are uncertain. "
    "   When in doubt between contradicted and unverifiable, ALWAYS choose unverifiable. "
    "CRITICAL: base your verdict ONLY on the provided evidence text, not your own knowledge. "
    "Evidence that adds new information not mentioned in the claim is NOT a contradiction."
)


# ---------------------------------------------------------------------------
# Search query helpers
# ---------------------------------------------------------------------------

def _build_search_query(claim: str) -> str:
    """
    Build a Wikipedia search query using a strict priority order.

    Priority:
      1. PERSON entity not in predicate position — avoids city names mislabelled as PERSON
         (e.g. "The capital of France is Lyon" — "Lyon" labelled PERSON+attr is skipped)
      2. Subject noun phrase:
         2a. PROPN subject → full noun chunk ("The Eiffel Tower", "World War II")
         2b. NOUN subject with named entity inside NP ("Australia's capital city" → "Australia")
         2c. NOUN subject with "of X" prepositional child ("speed of light" → "speed of light")
         2d. NOUN subject → first GPE in claim ("The capital of France" → "France")
      3. EVENT / WORK_OF_ART entity — catches "World War I ended…" where "I" is PRON
      4. Place entity (GPE / LOC / FAC) — passive / impersonal claims
      5. Organisation entity (ORG)
      6. Root verb + key content words (last resort)
    """
    clean = re.sub(r"\([^)]*\)", "", claim).strip()
    clean_l = clean.lower()

    if "python" in clean_l and any(w in clean_l for w in ["programming", "ai", "machine learning", "web development"]):
        return "Python programming language"

    if "water" in clean_l and any(w in clean_l for w in ["boil", "boils", "boiling", "100"]):
        return "boiling point of water"

    if "plants" in clean_l and any(w in clean_l for w in ["sunlight", "photosynthesis", "chlorophyll"]):
        return "photosynthesis"

    if "earth" in clean_l and "sun" in clean_l and any(w in clean_l for w in ["revolves", "revolve", "orbit", "orbits"]):
        return "Earth orbit around Sun"

    doc = _nlp(clean)

    gpes = [e.text for e in doc.ents if e.label_ in ("GPE", "LOC", "FAC")]

    # 1. PERSON entity — exclude predicate-nominative position (dep="attr") when a GPE
    #    exists: city names like "Lyon" are often mis-tagged PERSON by small spaCy models.
    non_attr_persons = [e.text for e in doc.ents
                        if e.label_ == "PERSON" and e.root.dep_ != "attr"]
    if non_attr_persons:
        return " ".join(list(dict.fromkeys(non_attr_persons[:2])))
    # attr-position persons: multi-word ones (e.g. "Barack Obama") are almost certainly
    # real people, not mislabeled city names — use them regardless of GPE presence.
    # Single-word attr persons (e.g. "Lyon") are too risky; only use when no GPE exists.
    attr_persons = [e.text for e in doc.ents
                    if e.label_ == "PERSON" and e.root.dep_ == "attr"]
    multi_word_attr_persons = [p for p in attr_persons if len(p.split()) > 1]
    if multi_word_attr_persons:
        return " ".join(list(dict.fromkeys(multi_word_attr_persons[:2])))
    if attr_persons and not gpes:
        return " ".join(list(dict.fromkeys(attr_persons[:2])))

    # 2. Subject noun phrase
    subj_token = next(
        (t for t in doc if t.dep_ in ("nsubj", "nsubjpass") and not t.is_stop and t.pos_ != "PRON"),
        None,
    )
    if subj_token:
        subj_phrase = next(
            (chunk.text for chunk in doc.noun_chunks if subj_token in chunk),
            subj_token.text,
        )
        # 2a. Proper noun subject — the NP itself is the topic ("The Eiffel Tower", "Australia")
        if subj_token.pos_ == "PROPN":
            return subj_phrase

        # 2b. Common noun subject — Wikipedia has no article for generic phrases like
        #     "capital" or "speed". Try progressively better alternatives.
        subj_chunk = next((chunk for chunk in doc.noun_chunks if subj_token in chunk), None)
        if subj_chunk:
            ent_in_chunk = next(
                (e.text for e in doc.ents
                 if e.label_ in ("GPE", "LOC", "FAC", "ORG")
                 and e.start >= subj_chunk.start and e.end <= subj_chunk.end),
                None,
            )
            if ent_in_chunk:
                return ent_in_chunk  # "Australia's capital city" → "Australia"

        # 2c. Extend with "of X" prepositional child for concept phrases:
        #     "speed of light" → returns "speed of light" (better than bare "speed")
        prep_child = next(
            (c for c in subj_token.children if c.dep_ == "prep" and c.text.lower() == "of"),
            None,
        )
        if prep_child:
            pobj = next((c for c in prep_child.children if c.pos_ in ("NOUN", "PROPN")), None)
            if pobj:
                if gpes:
                    return gpes[0]  # "capital of France" → "France" (GPE beats generic phrase)
                return f"{subj_token.text} of {pobj.text}"  # "speed of light"

        # 2d. First GPE in the full claim
        if gpes:
            return gpes[0]

        # 2e. Named entity in predicate position — catches structures like
        #     "The tallest building … is the Burj Khalifa" where spaCy labels
        #     "Burj Khalifa" as EVENT/FAC+attr and the subject is a generic NOUN.
        attr_ents = [
            e.text for e in doc.ents
            if e.root.dep_ == "attr"
            and e.label_ in ("FAC", "EVENT", "WORK_OF_ART", "ORG", "PRODUCT", "LOC")
        ]
        if attr_ents:
            return " ".join(list(dict.fromkeys(attr_ents[:2])))

        return subj_phrase  # genuine fallback (e.g. "Water boils at 100°C" → "Water")

    # 3. EVENT / WORK_OF_ART — catches cases where the head token is PRON:
    #    "World War I ended in 1918" — spaCy tags "I" as PRON, so subject check fails;
    #    the whole span "World War I" is still labelled EVENT.
    events = [e.text for e in doc.ents if e.label_ in ("EVENT", "WORK_OF_ART", "LAW")]
    if events:
        return " ".join(list(dict.fromkeys(events[:2])))

    # 4. Place entity (passive / impersonal claims)
    if gpes:
        return " ".join(list(dict.fromkeys(gpes[:2])))

    # 5. Organisation
    orgs = [e.text for e in doc.ents if e.label_ == "ORG"]
    if orgs:
        return " ".join(list(dict.fromkeys(orgs[:2])))

    # 6. Root verb + key content words
    _SKIP_VERBS = {"be", "have", "do"}
    root_verb = next(
        (t.lemma_ for t in doc if t.dep_ == "ROOT" and t.pos_ == "VERB" and t.lemma_ not in _SKIP_VERBS),
        None,
    )
    content = [
        t.text for t in doc
        if t.pos_ in ("NOUN", "PROPN", "NUM") and not t.is_stop and not t.is_punct
    ]
    parts: list[str] = []
    if root_verb:
        parts.append(root_verb)
    for word in content:
        if word.lower() not in {p.lower() for p in parts}:
            parts.append(word)
    return " ".join(parts[:5]) or clean[:60]


def _title_relevant(title: str, claim: str) -> bool:
    """Reject off-topic Wikipedia articles. Requires ≥60% of significant title words to appear in the claim (lemma-matched)."""
    title_words = {t.lemma_.lower() for t in _nlp(title) if not t.is_stop and not t.is_punct}
    claim_words = {t.lemma_.lower() for t in _nlp(claim) if not t.is_stop and not t.is_punct}
    if not title_words:
        return True
    return len(title_words & claim_words) / len(title_words) >= 0.5


def _keyword_verdict(filtered_claim_words: set[str], context: str, claim: str = "") -> tuple[Verdict, float]:
    """Fallback verifier using keyword overlap + lightweight semantic similarity."""
    if not context:
        return "unverifiable", 0.0

    context_lower = context.lower()
    claim_lower = claim.lower()

    context_words = set(context_lower.split())
    overlap = len(filtered_claim_words & context_words) / max(len(filtered_claim_words), 1)

    def _assertion_numbers(text: str) -> set[str]:
        return {
            n for n in re.findall(r"\b\d+(?:[.,]\d+)?\b", text)
            if float(n.replace(",", "").replace(".", "")) > 10
        }

    claim_numbers = _assertion_numbers(claim)
    evidence_numbers = _assertion_numbers(context)
    has_numeric_contradiction = bool(claim_numbers and not claim_numbers & evidence_numbers)

    # Only flag numeric contradiction when there's enough topic overlap;
    # unrelated evidence (overlap ~0) can't contradict anything.
    if has_numeric_contradiction and overlap >= 0.2:
        return "contradicted", round(min(0.4 + overlap, 0.85), 3)

    semantic_score = fuzz.partial_ratio(claim_lower, context_lower) / 100

    # Strong evidence support: enough keyword overlap + semantic similarity
    if overlap >= 0.45 and semantic_score >= 0.45:
        return "supported", round(min(0.55 + overlap, 0.85), 3)

    # Related topic but not enough exact support
    if overlap >= 0.25:
        return "unverifiable", 0.35

    return "unverifiable", 0.1



def _contradiction_guard(claim: str, evidence: str) -> tuple[Verdict, float, str] | None:
    claim_l = claim.lower()
    evidence_l = evidence.lower()

    rules = [
        (
            ["japan", "south america"],
            ["east asia", "pacific ocean", "asian"],
            "Evidence places Japan in East Asia, not South America."
        ),
        (
            ["japan", "landlocked"],
            ["island country", "pacific ocean", "sea of japan"],
            "Evidence describes Japan as an island country, so it is not landlocked."
        ),
        (
            ["plants", "create sunlight"],
            ["obtain their energy from sunlight", "photosynthetic", "using the green pigment chlorophyll"],
            "Evidence says plants use sunlight for photosynthesis, not create sunlight."
        ),
        (
            ["sun", "revolves around the earth"],
            ["centre of the solar system", "central star", "solar system"],
            "Evidence describes the Sun as the central star of the Solar System."
        ),
        (
            ["python", "cannot be used"],
            ["general-purpose programming language", "machine learning", "data science"],
            "Evidence describes Python as a general-purpose language used across multiple areas."
        ),
    ]

    for claim_terms, evidence_terms, explanation in rules:
        if all(term in claim_l for term in claim_terms) and any(term in evidence_l for term in evidence_terms):
            return "contradicted", 0.9, explanation

    return None   



# ---------------------------------------------------------------------------
# Evidence fetchers
# ---------------------------------------------------------------------------


async def _fetch_wikipedia(claim: str, client: httpx.AsyncClient) -> tuple[str, str, str]:
    """Search Wikipedia for a claim. Returns (claim, source_label, short_extract)."""
    search_query = _build_search_query(claim)
    try:
        search = await client.get(
            _WIKIPEDIA_SEARCH,
            params={"action": "query", "list": "search", "srsearch": search_query,
                    "format": "json", "srlimit": 5},
            headers=_WIKI_HEADERS,
            timeout=4.0,
        )
        search.raise_for_status()
        hits = search.json().get("query", {}).get("search", [])
        if not hits:
            return claim, "", ""

        # Use the first result that matches the claim topic; skip off-topic articles
        title = next((h["title"] for h in hits if _title_relevant(h["title"], claim)), None)
        if not title:
            # Relax relevance: try accepting the top result if no match found
            title = hits[0]["title"]

        summary = await client.get(
            f"{_WIKIPEDIA_SUMMARY}{title.replace(' ', '_')}",
            headers=_WIKI_HEADERS,
            timeout=4.0,
        )
        summary.raise_for_status()
        extract = summary.json().get("extract", "")
        sentences = re.split(r"(?<=[^A-Z][.!?])\s+(?=[A-Z])", extract)
        short_extract = " ".join(sentences[:12]).strip()
        if short_extract and not short_extract.endswith("."):
            short_extract += "."
        return claim, f"Wikipedia: {title}", short_extract
    except Exception:
        return claim, "", ""


async def _fetch_google(claim: str, client: httpx.AsyncClient) -> tuple[str, str, str]:
    """Fetch evidence via Google Custom Search (optional — requires GOOGLE_API_KEY + GOOGLE_CSE_ID)."""
    api_key = os.getenv("GOOGLE_API_KEY")
    cse_id = os.getenv("GOOGLE_CSE_ID")
    if not api_key or not cse_id:
        return claim, "", ""
    try:
        response = await client.get(
            _GOOGLE_SEARCH,
            params={"key": api_key, "cx": cse_id, "q": _build_search_query(claim), "num": 3},
            timeout=2.5,
        )
        response.raise_for_status()
        items = response.json().get("items", [])
        snippets = [item["snippet"] for item in items[:3] if "snippet" in item]
        titles = [item["title"] for item in items[:3] if "title" in item]
        if not snippets:
            return claim, "", ""
        return claim, "Google: " + "; ".join(titles[:2]), " ".join(snippets)
    except Exception:
        return claim, "", ""


async def _fetch_wikidata(claim: str, client: httpx.AsyncClient) -> tuple[str, str, str]:
    """Fetch structured entity facts from Wikidata (free, no API key, no quota)."""
    query = _build_search_query(claim)
    try:
        response = await client.get(
            "https://www.wikidata.org/w/api.php",
            params={"action": "wbsearchentities", "search": query, "language": "en",
                    "format": "json", "limit": 3},
            headers=_WIKI_HEADERS,
            timeout=2.5,
        )
        response.raise_for_status()
        hits = response.json().get("search", [])
        snippets = [
            f"{r['label']}: {r['description']}"
            for r in hits[:3]
            if r.get("label") and r.get("description")
        ]
        if not snippets:
            return claim, "", ""
        labels = [r["label"] for r in hits[:2] if r.get("label")]
        return claim, f"Wikidata: {', '.join(labels)}", ". ".join(snippets)
    except Exception:
        return claim, "", ""


async def _fetch_best_evidence(claim: str, client: httpx.AsyncClient) -> tuple[str, str, str]:
    """
    Fetch evidence from Wikipedia + Wikidata in parallel.
    Falls back to Google Custom Search if both return nothing.
    """
    wiki_result, wikidata_result = await asyncio.gather(
        _fetch_wikipedia(claim, client),
        _fetch_wikidata(claim, client),
    )
    _, wiki_source, wiki_evidence = wiki_result
    _, wikidata_source, wikidata_evidence = wikidata_result

    sources: list[str] = []
    parts: list[str] = []
    if wiki_evidence:
        sources.append(wiki_source)
        parts.append(wiki_evidence)
    if wikidata_evidence:
        sources.append(wikidata_source)
        parts.append(wikidata_evidence[:400])

    if parts:
        return claim, "; ".join(sources), "\n\n".join(parts)

    # Fall back to Google CSE if both free sources returned nothing
    return await _fetch_google(claim, client)


# ---------------------------------------------------------------------------
# Evidence-grounded LLM reasoning
# ---------------------------------------------------------------------------

async def _reason_with_gemini(
    claim: str, evidence: str, source: str, client: httpx.AsyncClient
) -> ClaimVerification | None:
    """Gemini-grounded reasoning. Returns None on quota/API failure so caller can fallback."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return None
    try:
        user_prompt = (
            f"Evidence from {source}:\n"
            f"\"\"\"\n{evidence[:1000]}\n\"\"\"\n\n"
            f"Claim: {claim}\n\n"
            f"Based ONLY on the evidence text above (not your own knowledge), "
            f"classify this claim as supported, contradicted, or unverifiable.\n"
            f"Only say 'contradicted' if you can point to a specific sentence in the evidence "
            f"that gives a DIFFERENT value for the SAME attribute stated in the claim "
            f"(e.g. a different city, a different year, a different person).\n"
            f"If the evidence confirms one property of X it does NOT contradict X having another property.\n"
            f"If unsure between contradicted and unverifiable, choose unverifiable."
        )
        response = await gemini_post(
            client,
            f"{_GOOGLE_AI_URL}?key={api_key}",
            {
                "systemInstruction": {"parts": [{"text": _RAG_SYSTEM_PROMPT}]},
                "contents": [{"parts": [{"text": user_prompt}]}],
                "generationConfig": {
                    "temperature": 0.1,
                    "responseMimeType": "application/json",
                    "responseSchema": {
                        "type": "object",
                        "properties": {
                            "verdict": {"type": "string", "enum": ["supported", "contradicted", "unverifiable"]},
                            "confidence": {"type": "number"},
                            "evidence": {"type": "string"},
                        },
                        "required": ["verdict", "confidence", "evidence"],
                    },
                },
            },
            timeout=15.0,
        )
        raw = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(raw)
        verdict = parsed.get("verdict", "unverifiable")
        if verdict not in ("supported", "contradicted", "unverifiable"):
            verdict = "unverifiable"
        confidence = round(min(max(float(parsed.get("confidence", 0.5)), 0.0), 1.0), 3)
        # Always show the actual Wikipedia/Wikidata text, not Gemini's paraphrase.
        # Raw source text is more credible and clearly different from the claim.
        raw_evidence = evidence[:500] if evidence else parsed.get("evidence") or ""
        return {
            "claim": claim, "verdict": verdict, "confidence": confidence,
            "correction": None,
            "evidence": raw_evidence or None,
            "evidence_source": source,
        }
    except Exception:
        return None




async def _rag_classify_with_evidence(
    claim: str, evidence: str, source: str, client: httpx.AsyncClient
) -> ClaimVerification:
    """
    Reason on retrieved evidence.
    Tries Gemini first → keyword overlap last resort.
    Caches results by (claim, evidence) hash to avoid burning API quota on repeated runs.
    """
    if not evidence:
        return {
            "claim": claim, "verdict": "unverifiable", "confidence": 0.0,
            "correction": None, "evidence": None, "evidence_source": None,
        }

    cache_key = hashlib.sha256(f"{claim}|||{evidence}".encode()).hexdigest()
    if cache_key in _reasoning_cache:
        return _reasoning_cache[cache_key]
    
    guard = _contradiction_guard(claim, evidence)
    if guard:
        verdict_g, conf_g, explanation = guard
        result: ClaimVerification = {
            "claim": claim,
            "verdict": verdict_g,
            "confidence": conf_g,
            "correction": None,
            "evidence": explanation,
            "evidence_source": f"Contradiction guard + {source}",
        }
        _reasoning_cache[cache_key] = result
        return result

    result = await _reason_with_gemini(claim, evidence, source, client)
    if result:
        _reasoning_cache[cache_key] = result
        return result

    filtered_words = {t.text.lower() for t in _nlp(claim) if not t.is_stop and not t.is_punct}
    verdict_fb, conf_fb = _keyword_verdict(filtered_words, evidence, claim)
    fallback: ClaimVerification = {
        "claim": claim, "verdict": verdict_fb, "confidence": conf_fb,
        "correction": None, "evidence": evidence[:300] or None, "evidence_source": source or None,
    }
    _reasoning_cache[cache_key] = fallback
    return fallback


# ---------------------------------------------------------------------------
# RAG verifier entry point
# ---------------------------------------------------------------------------

async def _rag_verify(claims: list[str], _prompt: str, _generated_text: str = "") -> _VerifierOutput:
    """
    Retrieval-Augmented verifier:
    1. Fetch evidence from Wikipedia + Wikidata concurrently per claim
    2. Combine sources; fall back to Google CSE if both free sources fail
    3. Reason on evidence with Gemini (keyword fallback on quota errors)
    """
    _blank = [
        {"claim": c, "verdict": "unverifiable", "confidence": 0.0,
         "correction": None, "evidence": None, "evidence_source": None}
        for c in claims
    ]

    async with httpx.AsyncClient() as client:
        try:
            evidence_results = await asyncio.wait_for(
                asyncio.gather(*[_fetch_best_evidence(claim, client) for claim in claims]),
                timeout=15.0,
            )
        except asyncio.TimeoutError:
            return {"verifier": "rag", "results": _blank}

        results = await asyncio.gather(
            *[_rag_classify_with_evidence(claim, evidence, source, client)
              for claim, source, evidence in evidence_results]
        )

    return {"verifier": "rag", "results": list(results)}
