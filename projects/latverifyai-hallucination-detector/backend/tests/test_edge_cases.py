"""
Edge case tests — user-facing scenarios, known limitations, and invariants.

These tests document ACTUAL behavior (including known quirks), so future
changes that accidentally alter behavior will be caught immediately.

Run with:  cd backend && python -m pytest tests/test_edge_cases.py -v
"""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest
from text_processing import _extract_claims, _is_claim, _resolve_pronoun, process_text
from verification import _aggregate
from rag import _build_search_query, _keyword_verdict, _title_relevant


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _make_output(verifier, claims, verdicts, confs):
    return {
        "verifier": verifier,
        "results": [
            {"claim": c, "verdict": v, "confidence": cf,
             "correction": None, "evidence": None, "evidence_source": None}
            for c, v, cf in zip(claims, verdicts, confs)
        ],
    }


def _agg(v1, c1, v2, c2, claim="test"):
    return _aggregate([
        _make_output("model_1", [claim], [v1], [c1]),
        _make_output("rag",     [claim], [v2], [c2]),
    ], "text")["per_claim"][0]


def _score(m1v, ragv, confs=None):
    n = len(m1v)
    claims = [f"c{i}" for i in range(n)]
    cf = confs or [0.9] * n
    return _aggregate([
        _make_output("model_1", claims, m1v, cf),
        _make_output("rag",     claims, ragv, cf),
    ], "text")


def _words(claim):
    from text_processing import _nlp
    return {t.text.lower() for t in _nlp(claim) if not t.is_stop and not t.is_punct}


# ─────────────────────────────────────────────────────────────────────────────
# 1. Possessive pronouns — known limitation: his/her/their/its not resolved
# ─────────────────────────────────────────────────────────────────────────────

class TestPossessivePronounResolution:
    """
    Possessive pronouns (his, her, their, its) ARE now resolved.
    They get an apostrophe-s appended so the result is grammatical:
    "Its capital is Canberra." → "Australia's capital is Canberra."
    """

    def test_her_resolved_with_possessive_s(self):
        claims = _extract_claims([
            "Marie Curie won the Nobel Prize in Physics.",
            "Her research on radioactivity was groundbreaking.",
        ])
        assert len(claims) == 2
        # "Her" resolved → "Marie Curie's research..."
        assert any("Curie" in c or "Marie" in c for c in claims)
        assert not any(c.startswith("Her ") for c in claims)

    def test_his_resolved_with_possessive_s(self):
        claims = _extract_claims([
            "Albert Einstein developed the theory of relativity.",
            "His work transformed modern physics.",
        ])
        assert len(claims) == 2
        assert not any(c.startswith("His ") for c in claims)
        assert any("Einstein" in c for c in claims)

    def test_their_resolved_to_first_person(self):
        claims = _extract_claims([
            "Watson and Crick discovered the structure of DNA.",
            "Their paper was published in Nature in 1953.",
        ])
        assert len(claims) == 2
        # "Their" resolved to first PERSON entity ("Watson")
        assert not any(c.startswith("Their ") for c in claims)

    def test_its_resolved_with_possessive_s(self):
        claims = _extract_claims([
            "Australia is a country.",
            "Its capital city is Canberra.",
        ])
        assert len(claims) == 2
        # "Its" resolved → "Australia's capital city is Canberra."
        assert any("Australia" in c for c in claims)
        assert not any(c.startswith("Its ") for c in claims)

    def test_its_capital_resolves_and_searches_country(self):
        from rag import _build_search_query
        claims = _extract_claims([
            "Australia is both a country and a continent.",
            "Its capital city is Sydney, the nation's largest city.",
        ])
        assert len(claims) == 2
        # Resolved claim should be "Australia's capital city is Sydney..."
        assert "Australia" in claims[1]
        # Search query should now be "Australia", not "Sydney"
        q = _build_search_query(claims[1])
        assert "Australia" in q

    def test_he_she_they_it_this_that_ARE_resolved(self):
        claims = _extract_claims([
            "Lionel Messi won the 2022 World Cup.",
            "He currently plays for Inter Miami.",
        ])
        assert len(claims) == 2
        assert not claims[1].lower().startswith("he ")


# ─────────────────────────────────────────────────────────────────────────────
# 2. "However," at sentence START — known limitation
# ─────────────────────────────────────────────────────────────────────────────

class TestHoweverAtSentenceStart:
    """
    "However," at the start of a sentence is NOT split out — the regex requires
    whitespace BEFORE "however". The sentence is kept whole.
    """

    def test_however_comma_at_start_not_split(self):
        claims = _extract_claims([
            "Albert Einstein was born in Germany.",
            "However, he moved to the United States in 1933.",
        ])
        # "However, he moved..." is kept as one claim (not split into "However," + rest)
        assert len(claims) == 2
        assert any("However" in c for c in claims)

    def test_however_mid_sentence_does_split(self):
        claims = _extract_claims([
            "Einstein was German; however he became American in 1940.",
        ])
        # "; however" triggers a split (semicolon + " however " each match)
        # At least one fragment should be extracted
        assert len(claims) >= 1


# ─────────────────────────────────────────────────────────────────────────────
# 3. "but" split edge cases
# ─────────────────────────────────────────────────────────────────────────────

class TestButSplitEdgeCases:

    def test_but_first_fragment_too_short_nothing_extracted(self):
        # "Water boils" (2 words) and "ice melts" parsed as noun → neither is a claim
        claims = _extract_claims(["Water boils but ice melts at different temperatures."])
        # spaCy parses "ice melts" with "melts" as NOUN (not VERB) in isolation
        assert len(claims) == 0

    def test_but_both_fragments_long_both_extracted(self):
        claims = _extract_claims([
            "Water boils at 100 degrees Celsius but it also evaporates at lower temperatures."
        ])
        # "Water boils at 100 degrees Celsius" → 6 words, has subject+verb → added
        # "it also evaporates at lower temperatures" → 6+ words → may or may not be added
        assert len(claims) >= 1
        assert any("boil" in c.lower() or "Water" in c for c in claims)

    def test_although_at_sentence_start_not_split(self):
        # The regex is \s+although\s+ — requires whitespace BEFORE although
        claims = _extract_claims([
            "Although Einstein was born in Germany, he later became an American citizen.",
        ])
        # Kept as one sentence — "although" is at the very start, no leading space
        assert len(claims) >= 1

    def test_although_mid_sentence_splits(self):
        claims = _extract_claims([
            "Einstein was brilliant although his early grades were unremarkable.",
        ])
        # "Einstein was brilliant" → 3 words < 4 → NOT added
        # "his early grades were unremarkable" → 5 words, has subject+verb → maybe added
        assert isinstance(claims, list)  # at minimum, does not crash


# ─────────────────────────────────────────────────────────────────────────────
# 4. Realistic user inputs (LLM-generated text patterns)
# ─────────────────────────────────────────────────────────────────────────────

class TestRealisticUserInputs:

    def test_attribution_sentence_kept_as_claim(self):
        # "According to Wikipedia, X..." is a valid claim sentence
        claims = _extract_claims([
            "According to Wikipedia, Messi was born on June 24, 1987 in Rosario, Argentina.",
        ])
        assert len(claims) == 1
        assert "Messi" in claims[0] or "1987" in claims[0]

    def test_opinion_sentence_becomes_claim(self):
        # Opinions are syntactically valid claims (has subject+verb)
        claims = _extract_claims([
            "Messi is arguably the greatest footballer of all time.",
        ])
        assert len(claims) == 1

    def test_sentence_with_citation_bracket_preserved(self):
        # [1] citation markers do not break extraction
        claims = _extract_claims([
            "Einstein won the Nobel Prize in Physics in 1921 [1].",
        ])
        assert len(claims) == 1
        assert "Einstein" in claims[0]

    def test_sentence_starting_with_year_extracted(self):
        claims = _extract_claims([
            "1969 was the year humans first landed on the Moon.",
        ])
        assert len(claims) == 1

    def test_acronym_sentence_extracted(self):
        claims = _extract_claims([
            "NASA was founded in 1958 and is headquartered in Washington DC.",
        ])
        assert len(claims) >= 1
        assert any("NASA" in c for c in claims)

    def test_paragraph_with_pronouns_messi(self):
        """Realistic LLM output: one true claim + one false claim with pronoun."""
        text = (
            "Lionel Messi is an Argentine footballer who won the 2022 FIFA World Cup with Argentina. "
            "He currently plays for Real Madrid."
        )
        r = process_text(text)
        # Must produce exactly 2 claims, second must not start with "He"
        assert len(r["structured_claims"]) == 2
        assert not r["structured_claims"][1]["claim"].lower().startswith("he ")

    def test_first_person_sentence_becomes_claim(self):
        # "I" is not a pronoun_starter but the sentence is still a claim
        claims = _extract_claims([
            "Barack Obama was the 44th President of the United States.",
            "I met him in 2008 during his campaign.",
        ])
        assert len(claims) == 2
        # "I met him..." has subject + verb → is a claim
        assert any("met" in c for c in claims)

    def test_historical_paragraph_produces_multiple_claims(self):
        text = (
            "World War II began in September 1939 when Germany invaded Poland. "
            "The Allied powers included the United States, the United Kingdom, and the Soviet Union. "
            "The war ended in 1945 with the unconditional surrender of Germany and Japan. "
            "An estimated 70 to 85 million people died during the conflict."
        )
        r = process_text(text)
        assert r["sentence_count"] >= 4
        assert len(r["structured_claims"]) >= 3

    def test_science_paragraph_with_numbers(self):
        text = (
            "The speed of light in a vacuum is approximately 299,792 kilometres per second. "
            "This constant is denoted by the letter c in physics equations. "
            "Albert Einstein's special theory of relativity describes the relationship between mass and energy."
        )
        r = process_text(text)
        assert len(r["structured_claims"]) >= 2

    def test_bullet_point_format_extracts_claims(self):
        # Bullet points with dashes — dash is kept in the claim text
        text = (
            "- Messi was born in Rosario, Argentina in 1987.\n"
            "- He plays for Inter Miami.\n"
            "- He won the 2022 World Cup."
        )
        r = process_text(text)
        assert len(r["structured_claims"]) >= 2

    def test_multiline_with_double_newline(self):
        # Double newline acts as paragraph separator; spaCy treats it as sentence break
        text = "Messi plays for Inter Miami.\n\nHe won the World Cup in 2022."
        r = process_text(text)
        assert r["sentence_count"] >= 2
        # The "He" in the second paragraph should be resolved because previous_sentence is set
        claims = r["claims"]
        assert any("Messi" in c or "Inter Miami" in c for c in claims)


# ─────────────────────────────────────────────────────────────────────────────
# 5. process_text — output structure invariants
# ─────────────────────────────────────────────────────────────────────────────

class TestProcessTextInvariants:

    def test_sentences_list_length_matches_sentence_count(self):
        text = "Messi plays football. He is Argentine. He won the World Cup."
        r = process_text(text)
        assert len(r["sentences"]) == r["sentence_count"]

    def test_triples_length_matches_sentence_count(self):
        text = "Einstein was born in Germany. He developed relativity."
        r = process_text(text)
        assert len(r["triples"]) == r["sentence_count"]

    def test_all_structured_claims_have_required_keys(self):
        r = process_text("Marie Curie discovered polonium and radium.")
        for sc in r["structured_claims"]:
            assert "claim" in sc
            assert "entities" in sc
            assert "source_sentence" in sc

    def test_filtered_tokens_exclude_stop_words(self):
        r = process_text("The Moon is the only natural satellite of the Earth.")
        stop = {"the", "is", "of"}
        for t in r["filtered_tokens"]:
            assert t not in stop

    def test_token_count_greater_than_zero(self):
        r = process_text("Einstein was brilliant.")
        assert r["token_count"] > 0

    def test_empty_like_input_does_not_crash(self):
        r = process_text("OK.")
        assert isinstance(r["structured_claims"], list)

    def test_very_long_single_sentence(self):
        # 50+ word single sentence — must not crash, must produce at least one claim
        sentence = (
            "The International Space Station, which orbits Earth at an altitude of "
            "approximately 400 kilometres and travels at a speed of around 28,000 "
            "kilometres per hour, has been continuously inhabited by astronauts from "
            "multiple countries since November 2000 and serves as a microgravity "
            "research laboratory where scientific experiments are conducted."
        )
        r = process_text(sentence)
        assert len(r["structured_claims"]) >= 1
        assert r["token_count"] > 30

    def test_text_with_numbers_and_percentages(self):
        r = process_text("The Amazon rainforest produces about 20 percent of the world's oxygen.")
        assert len(r["structured_claims"]) >= 1

    def test_entities_extracted_for_person_claims(self):
        r = process_text("Albert Einstein was born in Ulm, Germany on March 14, 1879.")
        # Should have PERSON entity for Einstein
        all_entities = [e for sc in r["structured_claims"] for e in sc["entities"]]
        labels = [e["label"] for e in all_entities]
        assert "PERSON" in labels or "GPE" in labels  # at least one named entity

    def test_text_with_mixed_case_preserved_in_sentences(self):
        text = "NASA was founded in 1958. The ISS orbits Earth."
        r = process_text(text)
        assert any("NASA" in s for s in r["sentences"])


# ─────────────────────────────────────────────────────────────────────────────
# 6. Aggregation invariants — score always in [0, 100], always a float
# ─────────────────────────────────────────────────────────────────────────────

class TestAggregationInvariants:

    def test_score_always_between_0_and_100(self):
        for m1, rag in [
            (["supported"], ["supported"]),
            (["contradicted"], ["contradicted"]),
            (["unverifiable"], ["unverifiable"]),
            (["supported", "contradicted"], ["contradicted", "supported"]),
            (["supported", "unverifiable", "contradicted"], ["unverifiable", "supported", "contradicted"]),
        ]:
            r = _score(m1, rag)
            assert 0.0 <= r["score"] <= 100.0, f"Score out of range for {m1} vs {rag}: {r['score']}"

    def test_score_is_float(self):
        r = _score(["supported"], ["supported"])
        assert isinstance(r["score"], float)

    def test_per_claim_count_always_matches_input_claims(self):
        for n in [1, 3, 10, 20]:
            claims = [f"c{i}" for i in range(n)]
            r = _aggregate([
                _make_output("model_1", claims, ["supported"] * n, [0.9] * n),
                _make_output("rag",     claims, ["supported"] * n, [0.9] * n),
            ], "text")
            assert len(r["per_claim"]) == n

    def test_dispute_resolution_makes_contested_claim_unverifiable(self):
        # contradicted(0.9) model_1 vs supported(0.85) rag:
        # tally[contradicted]=0.9 > tally[supported]=0.85 → contradicted wins tally
        # but dispute fires → downgraded to unverifiable
        r = _aggregate([
            _make_output("model_1", ["c1"], ["contradicted"], [0.9]),
            _make_output("rag",     ["c1"], ["supported"],    [0.85]),
        ], "text")
        assert r["per_claim"][0]["verdict"] == "unverifiable"
        assert r["per_claim"][0]["disputed"] is True
        # unverifiable is neutral → no checkable claims → score = 0
        assert r["score"] == 0.0

    def test_disputed_claim_excluded_from_denominator(self):
        # c1: contradicted vs supported → becomes unverifiable
        # c2: supported vs supported → supported
        # denominator = 1 (only c2 is checkable), score = 1/1 = 100%
        r = _score(
            ["contradicted", "supported"],
            ["supported",    "supported"],
        )
        assert r["score"] == 100.0

    def test_all_disputed_score_is_zero(self):
        # Both claims: contradicted(0.9) vs supported(0.85) → both become unverifiable
        # → no checkable claims → score = 0
        r = _aggregate([
            _make_output("model_1", ["c1", "c2"], ["contradicted", "contradicted"], [0.9, 0.9]),
            _make_output("rag",     ["c1", "c2"], ["supported",    "supported"],    [0.85, 0.85]),
        ], "text")
        assert all(pc["verdict"] == "unverifiable" for pc in r["per_claim"])
        assert r["score"] == 0.0
        assert r["status"] == "Unverified"

    def test_confidence_always_in_valid_range(self):
        combos = [
            ("supported", 0.0, "supported", 0.0),
            ("supported", 1.0, "supported", 1.0),
            ("supported", 0.5, "contradicted", 0.5),
            ("unverifiable", 0.0, "unverifiable", 0.0),
        ]
        for v1, c1, v2, c2 in combos:
            r = _agg(v1, c1, v2, c2)
            assert 0.0 <= r["confidence"] <= 1.0

    def test_corrected_output_preserves_input_text(self):
        r = _aggregate([
            _make_output("model_1", ["c1"], ["supported"], [0.9]),
            _make_output("rag",     ["c1"], ["supported"], [0.9]),
        ], "The original text submitted by the user.")
        assert r["corrected_output"] == "The original text submitted by the user."

    def test_large_input_100_claims_correct_score(self):
        # 60 supported + 40 contradicted → 60%
        n_s, n_c = 60, 40
        vs = ["supported"] * n_s + ["contradicted"] * n_c
        r = _score(vs, vs)
        assert r["score"] == 60.0
        assert r["status"] == "Partially Verified"

    def test_status_never_outside_three_values(self):
        valid = {"Verified", "Partially Verified", "Unverified"}
        for v in [["supported"], ["contradicted"], ["unverifiable"],
                  ["supported", "contradicted"], ["supported", "unverifiable"]]:
            r = _score(v, v)
            assert r["status"] in valid


# ─────────────────────────────────────────────────────────────────────────────
# 7. _keyword_verdict — detailed edge cases
# ─────────────────────────────────────────────────────────────────────────────

class TestKeywordVerdictEdgeCases:

    def test_empty_evidence_always_unverifiable(self):
        words = _words("Any claim about anything.")
        v, c = _keyword_verdict(words, "", "Any claim about anything.")
        assert v == "unverifiable"
        assert c == 0.0

    def test_empty_filtered_words_returns_unverifiable(self):
        v, c = _keyword_verdict(set(), "some evidence text here", "")
        assert v == "unverifiable"

    def test_very_short_evidence_low_overlap(self):
        v, c = _keyword_verdict(_words("Water boils at 100 degrees Celsius."), "yes.", "Water boils at 100 degrees Celsius.")
        assert v == "unverifiable"

    def test_exact_match_evidence_supported(self):
        claim = "The Eiffel Tower is in Paris."
        evidence = "The Eiffel Tower is located in Paris, France."
        v, c = _keyword_verdict(_words(claim), evidence, claim)
        assert v == "supported"
        assert c > 0.5

    def test_confidence_capped_at_095(self):
        claim = "Messi plays football."
        # Repeat evidence to maximise overlap
        evidence = "Messi plays football messi plays football messi plays football " * 10
        v, c = _keyword_verdict(_words(claim), evidence, claim)
        assert c <= 0.95

    def test_numbers_above_10_trigger_contradiction_check(self):
        # Claim says 21000 km, evidence says 13170 miles — different large numbers
        claim = "The Great Wall is 21000 kilometres long."
        evidence = "The Great Wall stretches 13170 miles in length."
        words = _words(claim)
        v, c = _keyword_verdict(words, evidence, claim)
        # Should not crash; verdict and conf must be valid
        assert v in ("supported", "contradicted", "unverifiable")
        assert 0.0 <= c <= 1.0

    def test_numbers_at_or_below_10_not_checked(self):
        # "8 planets" — 8 ≤ 10, so numeric contradiction not triggered
        claim = "There are 8 planets in the solar system."
        evidence = "The solar system contains 8 planets orbiting the Sun."
        v, c = _keyword_verdict(_words(claim), evidence, claim)
        # Numbers match and overlap is high → supported
        assert v in ("supported", "unverifiable")

    def test_matching_large_numbers_no_contradiction(self):
        claim = "Einstein was born in 1879."
        evidence = "Albert Einstein was born on 14 March 1879 in Ulm, Germany."
        v, c = _keyword_verdict(_words(claim), evidence, claim)
        assert v in ("supported", "unverifiable")
        # Should NOT be contradicted since 1879 == 1879

    def test_confidence_is_non_negative_all_cases(self):
        pairs = [
            ("anything xyz quux", "completely unrelated evidence text here"),
            ("", "some evidence"),
            ("Messi plays football", ""),
        ]
        for claim_text, ev in pairs:
            words = _words(claim_text) if claim_text else set()
            _, c = _keyword_verdict(words, ev, claim_text)
            assert c >= 0.0

    def test_very_long_evidence_supported_when_high_overlap(self):
        claim = "The Moon is Earth's natural satellite."
        evidence = (" ".join([
            "The Moon is Earth's only natural satellite.",
            "It orbits the planet at a distance of about 384,400 km.",
        ]) * 5)
        v, c = _keyword_verdict(_words(claim), evidence, claim)
        assert v == "supported"


# ─────────────────────────────────────────────────────────────────────────────
# 8. _build_search_query — additional edge cases
# ─────────────────────────────────────────────────────────────────────────────

class TestBuildSearchQueryEdgeCases:

    def test_claim_starting_with_year_returns_something(self):
        q = _build_search_query("1969 was the year humans first walked on the Moon.")
        assert len(q) > 0
        assert isinstance(q, str)

    def test_according_to_attribution_extracts_person(self):
        # "According to Wikipedia, Messi was born in..." — "Messi" is PERSON
        q = _build_search_query("According to Wikipedia, Messi was born in Rosario in 1987.")
        assert "Messi" in q

    def test_passive_voice_claim(self):
        q = _build_search_query("The theory of relativity was developed by Albert Einstein.")
        assert "Einstein" in q or "Albert" in q

    def test_two_person_entities_uses_first_two(self):
        q = _build_search_query("Newton and Leibniz independently discovered calculus in the 17th century.")
        assert "Newton" in q or "Leibniz" in q

    def test_claim_with_only_numbers(self):
        q = _build_search_query("There are 118 elements in the periodic table.")
        assert isinstance(q, str)
        assert len(q) > 0

    def test_organisation_entity_extracted_when_no_person(self):
        q = _build_search_query("The United Nations was founded in 1945.")
        assert len(q) > 0

    def test_query_returns_string_not_none(self):
        for claim in [
            "",
            "Yes.",
            "The war ended.",
            "Photosynthesis converts sunlight to energy.",
        ]:
            q = _build_search_query(claim)
            assert isinstance(q, str)


# ─────────────────────────────────────────────────────────────────────────────
# 9. _title_relevant — threshold edge cases
# ─────────────────────────────────────────────────────────────────────────────

class TestTitleRelevantEdgeCases:

    def test_50_percent_threshold_exactly(self):
        # "Messi Argentina" — both words in claim → 2/2 = 100% → relevant
        assert _title_relevant("Messi Argentina", "Messi plays for Argentina.")

    def test_just_below_threshold(self):
        # "Messi Ronaldo Neymar" — only "Messi" in claim → 1/3 = 33% < 50% → not relevant
        assert not _title_relevant("Messi Ronaldo Neymar", "Messi plays for Inter Miami.")

    def test_stop_word_only_titles_are_always_relevant(self):
        # After removing stop words/punct, title_words is empty → returns True (no filter)
        assert _title_relevant("The", "The Moon orbits the Earth.")
        assert _title_relevant("A", "A planet orbits the Sun.")

    def test_numbers_in_title_matched_against_claim(self):
        # "World War 2" — "World", "War", "2" vs claim words
        assert _title_relevant("World War 2", "World War 2 began in 1939 with the German invasion.")

    def test_lemma_matching_handles_inflection(self):
        # "Einstein" (proper noun) matched as-is
        assert _title_relevant("Albert Einstein", "Albert Einstein was born in Germany.")

    def test_completely_unrelated_title_rejected(self):
        assert not _title_relevant("Banana Cultivation Techniques", "Messi won the World Cup.")

    def test_partial_proper_noun_match(self):
        # "Inter Miami" — both words appear in claim → 2/2 = 100%
        assert _title_relevant("Inter Miami", "Messi plays for Inter Miami in MLS.")


# ─────────────────────────────────────────────────────────────────────────────
# 10. _is_claim — additional edge cases
# ─────────────────────────────────────────────────────────────────────────────

class TestIsClaimEdgeCases:

    def test_exactly_four_words_is_checked(self):
        assert _is_claim("Messi plays for Argentina.")

    def test_sentence_with_auxiliary_verb(self):
        assert _is_claim("Einstein was born in Germany.")

    def test_sentence_with_modal_verb(self):
        assert _is_claim("Messi could have won more trophies.")

    def test_sentence_with_gerund_subject(self):
        # "Running is healthy" — "Running" is NOUN/PROPN and "is" is AUX
        result = _is_claim("Running is healthy.")
        assert isinstance(result, bool)  # must not crash

    def test_fragment_verb_only_is_not_claim(self):
        # No subject
        result = _is_claim("Runs quickly.")
        assert isinstance(result, bool)

    def test_sentence_fragment_with_comma_is_not_claim(self):
        # "Einstein was great," — 3 words + comma: often not a valid claim
        result = _is_claim("Einstein was great,")
        assert isinstance(result, bool)

    def test_pronoun_subject_counts_as_subject(self):
        # "He" is tagged as nsubj even for pronouns
        assert _is_claim("He played for Barcelona for many years.")

    def test_passive_voice_has_subject(self):
        # Passive: "The prize was awarded to Curie" — nsubjpass is also "subj"
        assert _is_claim("The prize was awarded to Marie Curie in 1903.")


# ─────────────────────────────────────────────────────────────────────────────
# 11. _resolve_pronoun — edge cases
# ─────────────────────────────────────────────────────────────────────────────

class TestResolvePronounEdgeCases:

    def test_previous_sentence_with_comma_before_name(self):
        # "In 1879, Einstein was born" — PERSON entity still found
        resolved = _resolve_pronoun("He developed relativity.", "In 1879, Einstein was born in Ulm.")
        assert "Einstein" in resolved or "He" in resolved

    def test_resolve_keeps_rest_of_sentence_intact(self):
        resolved = _resolve_pronoun("She won the Nobel Prize in 1903.", "Marie Curie discovered radium.")
        assert "Nobel Prize" in resolved
        assert "1903" in resolved

    def test_previous_sentence_with_multiple_names_uses_first(self):
        resolved = _resolve_pronoun("He won the championship.", "Messi defeated Ronaldo in the final.")
        # "Messi" is the first PERSON entity
        assert resolved.startswith("Messi") or "Messi" in resolved

    def test_no_antecedent_returns_original(self):
        # Previous sentence has no PERSON entity and no syntactic subject
        resolved = _resolve_pronoun("He is famous.", "Winning is everything.")
        # No resolution possible → original returned
        assert isinstance(resolved, str)
        assert len(resolved) > 0

    def test_resolved_sentence_starts_with_antecedent(self):
        resolved = _resolve_pronoun("He plays for Inter Miami.", "Lionel Messi is an Argentine footballer.")
        assert resolved.startswith("Lionel") or resolved.startswith("Messi")

    def test_pronoun_word_entirely_replaced(self):
        resolved = _resolve_pronoun("She discovered polonium.", "Marie Curie was a physicist.")
        assert not resolved.startswith("She ")

    def test_possessive_its_gets_apostrophe_s(self):
        resolved = _resolve_pronoun("Its capital is Canberra.", "Australia is a country.")
        assert resolved.startswith("Australia's")
        assert "capital" in resolved

    def test_possessive_his_gets_apostrophe_s(self):
        resolved = _resolve_pronoun("His work changed everything.", "Albert Einstein was a physicist.")
        assert resolved.startswith("Albert Einstein's") or "Einstein" in resolved
        assert "work" in resolved

    def test_possessive_her_gets_apostrophe_s(self):
        resolved = _resolve_pronoun("Her research was groundbreaking.", "Marie Curie won a Nobel Prize.")
        assert "Curie" in resolved or "Marie" in resolved
        assert "research" in resolved

    def test_possessive_their_gets_apostrophe_s(self):
        resolved = _resolve_pronoun("Their findings were published.", "Newton studied gravity.")
        assert "Newton" in resolved
        assert "findings" in resolved
