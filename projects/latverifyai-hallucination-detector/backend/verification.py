"""
Claim verification pipeline

Two verifiers run in parallel for every claim:
  - model_1: Gemini 2.5 Flash — parametric knowledge (weight 1)
  - rag:     Wikipedia/Wikidata retrieval + Gemini reasoning (weight 1)

Results are aggregated using weighted voting to produce a final verdict,
confidence score, and an AI-generated verification report.
Only verifiers that return a non-zero confidence contribute to the final score.
"""

import asyncio
import json
import os

import httpx

from verification_types import ClaimVerification, VerificationResult, VerifierResult, _VerifierOutput, Verdict
from rate_limit import gemini_post
from rag import _rag_verify

_GEMINI_MODEL = "gemini-2.5-flash"
_GOOGLE_AI_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{_GEMINI_MODEL}:generateContent"

_GEMINI_SYSTEM_PROMPT = (
    "You are a precise fact-checking assistant. "
    "A source text is provided for context only — verify the claim using YOUR OWN training knowledge, "
    "not by checking whether it appears in the source text. "
    "Classify the claim as exactly one of: 'supported', 'contradicted', or 'unverifiable'. "
    "Use 'supported' only if the claim is factually accurate in all its key parts. "
    "Use 'contradicted' only if the MAIN assertion of the claim is definitively and entirely false. "
    "Use 'unverifiable' if: the claim mixes correct and incorrect details, some parts are right but others are wrong, "
    "the claim is only partially true, or you cannot fully confirm or deny it from your training data. "
    "When in doubt between 'contradicted' and 'unverifiable', always prefer 'unverifiable'. "
    "Respond with ONLY valid JSON matching this schema exactly: "
    "{\"verdict\": \"supported|contradicted|unverifiable\", "
    "\"confidence\": 0.0-1.0, "
    "\"evidence\": \"2-3 sentences with specific facts, figures, or the correct information if wrong\"}"
)


# ---------------------------------------------------------------------------
# Gemini parametric verifier (model_1)
# ---------------------------------------------------------------------------

async def _gemini_classify(claim: str, context: str, client: httpx.AsyncClient) -> ClaimVerification:
    """Call Gemini with no external retrieval — reasons from its own training knowledge."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return {
            "claim": claim, "verdict": "unverifiable", "confidence": 0.0,
            "correction": None, "evidence": None, "evidence_source": None,
        }
    try:
        user_message = (
            f"Source text (context only — do NOT treat this as evidence; verify using your own knowledge):\n"
            f"\"\"\"\n{context[:3000]}\n\"\"\"\n\n"
            f"Claim to verify using your own training knowledge: {claim}"
        ) if context else f"Claim to verify: {claim}"
        response = await gemini_post(
            client,
            f"{_GOOGLE_AI_URL}?key={api_key}",
            {
                "systemInstruction": {"parts": [{"text": _GEMINI_SYSTEM_PROMPT}]},
                "contents": [{"parts": [{"text": user_message}]}],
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
        )
        raw = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(raw)
        verdict = parsed.get("verdict", "unverifiable")
        if verdict not in ("supported", "contradicted", "unverifiable"):
            verdict = "unverifiable"
        confidence = round(min(max(float(parsed.get("confidence", 0.5)), 0.0), 1.0), 3)
        return {
            "claim": claim,
            "verdict": verdict,
            "confidence": confidence,
            "correction": None,
            "evidence": parsed.get("evidence") or None,
            "evidence_source": "Gemini 2.5 Flash (parametric knowledge)",
        }
    except Exception as e:
        print(f"[Gemini verifier] {type(e).__name__}: {e}")
        return {
            "claim": claim, "verdict": "unverifiable", "confidence": 0.0,
            "correction": None, "evidence": None, "evidence_source": None,
        }


async def _model_1_verify(claims: list[str], prompt: str, generated_text: str = "") -> _VerifierOutput:
    """Gemini 2.5 Pro — NLI classification using parametric training knowledge."""
    async with httpx.AsyncClient() as client:
        results = await asyncio.gather(*[_gemini_classify(c, generated_text, client) for c in claims])
    return {"verifier": "model_1", "results": list(results)}


# ---------------------------------------------------------------------------
# Verifier registry
# ---------------------------------------------------------------------------

_VERIFIER_CONFIG: dict[str, dict] = {
    "model_1": {"fn": _model_1_verify, "weight": 1.0, "enabled": True},
    "rag":     {"fn": _rag_verify,     "weight": 1.0, "enabled": True},
}

_VERIFIER_LABELS = {
    "model_1": "Gemini AI (parametric knowledge)",
    "rag":     "RAG — Wikipedia / Wikidata + Gemini",
}


# ---------------------------------------------------------------------------
# Aggregator
# ---------------------------------------------------------------------------

def _aggregate(outputs: list[_VerifierOutput], generated_text: str) -> VerificationResult:
    """Weighted voting per claim, then derive overall score and status."""
    if not outputs or not outputs[0]["results"]:
        return {
            "per_claim": [], "score": 0.0, "status": "Unverified",
            "corrected_output": generated_text, "report": "",
        }

    num_claims = len(outputs[0]["results"])
    per_claim: list[ClaimVerification] = []

    for i in range(num_claims):
        claim = outputs[0]["results"][i]["claim"]
        tally: dict[str, float] = {"supported": 0.0, "contradicted": 0.0, "unverifiable": 0.0}
        breakdown: list[VerifierResult] = []

        active_weight = 0.0
        for output in outputs:
            weight = _VERIFIER_CONFIG[output["verifier"]]["weight"]
            r = output["results"][i]
            if r["confidence"] > 0.0:
                tally[r["verdict"]] += r["confidence"] * weight
                active_weight += weight
            breakdown.append({
                "verifier": _VERIFIER_LABELS.get(output["verifier"], output["verifier"]),
                "verdict": r["verdict"],
                "confidence": r["confidence"],
                "evidence": r.get("evidence"),
                "source": r.get("evidence_source"),
            })

        max_score = max(tally.values())
        final_verdict: Verdict = (
             "unverifiable" if max_score == 0.0
            else max(tally, key=lambda k: tally[k])
)

        verifier_verdicts = {output["results"][i]["verdict"] for output in outputs}
        disputed = "supported" in verifier_verdicts and "contradicted" in verifier_verdicts

        # When verifiers directly disagree (one supported, one contradicted) resolve
        # conservatively as unverifiable — a mixed signal means partial truth, not a lie.
        if disputed and final_verdict == "contradicted":
            final_verdict = "unverifiable"

        # Divide only by the weight of verifiers that agreed with the winning verdict.
        # Using total active weight would dilute the score when verifiers disagree
        # (e.g. Gemini 90% SUPPORTED + RAG 50% UNVERIFIABLE → 45% instead of 90%).
        winning_weight = sum(
            _VERIFIER_CONFIG[out["verifier"]]["weight"]
            for out in outputs
            if out["results"][i]["verdict"] == final_verdict
            and out["results"][i]["confidence"] > 0.0
        )
        confidence = round(tally[final_verdict] / max(winning_weight, 1.0), 3)

        best = max((output["results"][i] for output in outputs), key=lambda r: r["confidence"])
        per_claim.append({
            "claim": claim,
            "verdict": final_verdict,
            "confidence": confidence,
            "correction": None,
            "evidence": best.get("evidence"),
            "evidence_source": best.get("evidence_source"),
            "breakdown": breakdown,
            "disputed": disputed,
        })

    supported = sum(1 for c in per_claim if c["verdict"] == "supported")
    contradicted = sum(1 for c in per_claim if c["verdict"] == "contradicted")
    checkable = supported + contradicted
    # Only count claims with a definitive verdict; unverifiable claims are neutral.
    score = round((supported / checkable) * 100, 1) if checkable else 0.0
    status = "Verified" if score >= 75 else "Partially Verified" if score >= 40 else "Unverified"

    return {
        "per_claim": per_claim, "score": score, "status": status,
        "corrected_output": generated_text, "report": "",
    }


# ---------------------------------------------------------------------------
# Report generation
# ---------------------------------------------------------------------------

def _build_report_prompt(
    per_claim: list[ClaimVerification], generated_text: str, score: float, status: str
) -> str:
    claim_lines = []
    for i, c in enumerate(per_claim, 1):
        disputed_tag = " ⚠ DISPUTED" if c.get("disputed") else ""
        parts = [f'{i}. "{c["claim"][:80]}" → {c["verdict"].upper()} ({int(c["confidence"] * 100)}%){disputed_tag}']
        for b in c.get("breakdown", []):
            parts.append(
                f'   • {b["verifier"]}: {b["verdict"]} ({int(b["confidence"] * 100)}%)'
                f' — {b["source"] or "no source"}'
            )
        claim_lines.append("\n".join(parts))

    return (
        f'You are a verification analyst. Write a clear 3-4 sentence report for the following fact-check.\n\n'
        f'Text checked:\n"""\n{generated_text[:500]}\n"""\n\n'
        f'Overall result: {score}% verified — {status}\n\n'
        f'Claims checked:\n' + "\n\n".join(claim_lines) + "\n\n"
        f'In your report explain: (1) what sources were consulted and how evidence was retrieved from the web, '
        f'(2) how Gemini parametric knowledge compared against retrieved Wikipedia/Wikidata evidence, '
        f'(3) which claims are reliable or concerning and why, noting any disputed claims where verifiers disagreed.'
    )


async def _generate_report(
    per_claim: list[ClaimVerification], generated_text: str, score: float, status: str
) -> str:
    """Write a human-readable verification report using Gemini."""
    prompt = _build_report_prompt(per_claim, generated_text, score, status)

    gemini_key = os.getenv("GEMINI_API_KEY")
    if gemini_key:
        try:
            async with httpx.AsyncClient() as client:
                r = await gemini_post(
                    client,
                    f"{_GOOGLE_AI_URL}?key={gemini_key}",
                    {
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {"temperature": 0.3},
                    },
                )
                return r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
        except Exception:
            pass

    return ""


# ---------------------------------------------------------------------------
# Key claim extraction (quota-aware — one API call for the whole text)
# ---------------------------------------------------------------------------

_MAX_CLAIMS = 3


async def extract_key_claims(text: str, prompt: str) -> list[dict]:
    """
    Use Gemini to pull the most important verifiable factual claims from the text.
    Returns at most _MAX_CLAIMS structured claim dicts.
    Falls back to an empty list on any error so the caller can use rule-based extraction.
    """
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return []
    extraction_prompt = (
        f"Original prompt that generated this text:\n\"{prompt}\"\n\n"
        f"Text to analyse:\n\"\"\"\n{text[:3000]}\n\"\"\"\n\n"
        f"Identify the {_MAX_CLAIMS} most important, specific, and independently verifiable "
        f"factual claims in the text. Only include claims that assert a concrete fact "
        f"(name, date, number, event, location, relationship) that can be checked against "
        f"external knowledge. Skip opinions, instructions, and vague or rhetorical statements. "
        f"Each claim must be a complete, self-contained sentence."
    )
    try:
        async with httpx.AsyncClient() as client:
            response = await gemini_post(
                client,
                f"{_GOOGLE_AI_URL}?key={api_key}",
                {
                    "contents": [{"parts": [{"text": extraction_prompt}]}],
                    "generationConfig": {
                        "temperature": 0.1,
                        "responseMimeType": "application/json",
                        "responseSchema": {
                            "type": "object",
                            "properties": {
                                "claims": {
                                    "type": "array",
                                    "items": {"type": "string"},
                                }
                            },
                            "required": ["claims"],
                        },
                    },
                },
            )
            response.raise_for_status()
            raw = response.json()["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(raw)
            claims = [c.strip() for c in parsed.get("claims", []) if c.strip()][:_MAX_CLAIMS]
            return [{"claim": c, "entities": [], "source_sentence": c} for c in claims]
    except Exception as e:
        print(f"[Claim extraction] {type(e).__name__}: {e}")
        return []


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------

async def verify_claims(
    structured_claims: list[dict], prompt: str, generated_text: str
) -> VerificationResult:
    """Fan out to all enabled verifiers in parallel, aggregate results, generate report."""
    if not structured_claims:
        return {
            "per_claim": [], "score": 100.0, "status": "Verified",
            "corrected_output": generated_text, "report": "",
        }

    claims = [item["claim"] for item in structured_claims]
    active = [cfg for cfg in _VERIFIER_CONFIG.values() if cfg["enabled"]]
    outputs = await asyncio.gather(*[cfg["fn"](claims, prompt, generated_text) for cfg in active])

    result = _aggregate(list(outputs), generated_text)
    return result
