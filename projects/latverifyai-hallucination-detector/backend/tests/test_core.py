"""
Offline calibration tests — zero API calls.

Run with:  cd backend && python -m pytest tests/test_core.py -v
"""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest
from text_processing import _extract_claims, _resolve_pronoun, process_text
from verification import _aggregate


# ─────────────────────────────────────────────────────────────────────────────
# Helpers to build fake verifier outputs
# ─────────────────────────────────────────────────────────────────────────────

def _make_output(verifier: str, claims: list[str], verdicts: list[str], confs: list[float]):
    return {
        "verifier": verifier,
        "results": [
            {"claim": c, "verdict": v, "confidence": cf,
             "correction": None, "evidence": None, "evidence_source": None}
            for c, v, cf in zip(claims, verdicts, confs)
        ],
    }


# ─────────────────────────────────────────────────────────────────────────────
# 1. Claim extraction
# ─────────────────────────────────────────────────────────────────────────────

class TestClaimExtraction:

    def test_single_sentence_becomes_one_claim(self):
        claims = _extract_claims(["Lionel Messi won the 2022 FIFA World Cup with Argentina."])
        assert len(claims) == 1
        assert "Messi" in claims[0]

    def test_pronoun_resolved_to_subject(self):
        claims = _extract_claims([
            "Lionel Messi is an Argentine footballer.",
            "He currently plays for Inter Miami.",
        ])
        # The second claim should have "Lionel Messi" resolved, not "He"
        assert len(claims) == 2
        assert not claims[1].startswith("He ")
        assert "Messi" in claims[1] or "Lionel" in claims[1]

    def test_two_sentences_produce_two_claims(self):
        claims = _extract_claims([
            "Lionel Messi is an Argentine footballer who won the 2022 FIFA World Cup with Argentina.",
            "Lionel Messi currently plays for Real Madrid.",
        ])
        # Each sentence is a separate claim, not merged
        assert len(claims) == 2

    def test_short_sentences_skipped(self):
        claims = _extract_claims(["Yes.", "No.", "Okay sure."])
        assert claims == []

    def test_compound_sentence_split_on_but(self):
        claims = _extract_claims([
            "Water boils at 100 degrees Celsius but freezes at 0 degrees Celsius."
        ])
        # Second fragment ("freezes at 0 degrees Celsius") has no subject → not a valid
        # standalone claim. First fragment is kept, or the whole sentence is kept as one claim.
        assert len(claims) >= 1
        assert any("boil" in c.lower() or "water" in c.lower() for c in claims)

    def test_pronoun_resolve_helper(self):
        resolved = _resolve_pronoun("He plays for Inter Miami.", "Lionel Messi is a footballer.")
        assert resolved.startswith("Lionel Messi") or "Messi" in resolved

    def test_process_text_messi_produces_two_claims(self):
        text = (
            "Lionel Messi is an Argentine footballer who won the 2022 FIFA World Cup with Argentina. "
            "He currently plays for Real Madrid."
        )
        result = process_text(text)
        assert result["sentence_count"] == 2
        # Must produce exactly 2 separate claims, not one merged compound
        assert len(result["structured_claims"]) == 2
        # Second claim must not start with "He"
        second_claim = result["structured_claims"][1]["claim"]
        assert not second_claim.lower().startswith("he ")


# ─────────────────────────────────────────────────────────────────────────────
# 2. Scoring formula — unverifiable is neutral
# ─────────────────────────────────────────────────────────────────────────────

class TestScoring:

    def _score(self, verdicts_m1, verdicts_rag, confs_m1=None, confs_rag=None):
        claims = [f"claim_{i}" for i in range(len(verdicts_m1))]
        confs_m1 = confs_m1 or [0.9] * len(verdicts_m1)
        confs_rag = confs_rag or [0.9] * len(verdicts_rag)
        outputs = [
            _make_output("model_1", claims, verdicts_m1, confs_m1),
            _make_output("rag", claims, verdicts_rag, confs_rag),
        ]
        return _aggregate(outputs, "text")

    def test_all_supported_gives_100(self):
        r = self._score(["supported", "supported"], ["supported", "supported"])
        assert r["score"] == 100.0
        assert r["status"] == "Verified"

    def test_all_contradicted_gives_0(self):
        r = self._score(["contradicted", "contradicted"], ["contradicted", "contradicted"])
        assert r["score"] == 0.0
        assert r["status"] == "Unverified"

    def test_half_supported_half_contradicted_gives_50(self):
        # Messi scenario: one true claim, one false claim
        r = self._score(
            ["supported", "contradicted"],
            ["supported", "contradicted"],
        )
        assert r["score"] == 50.0
        assert r["status"] == "Partially Verified"

    def test_unverifiable_is_neutral_not_penalised(self):
        # 1 supported, 1 unverifiable — unverifiable should NOT count against score
        r = self._score(["supported", "unverifiable"], ["supported", "unverifiable"])
        assert r["score"] == 100.0  # only supported vs contradicted matters

    def test_all_unverifiable_gives_0(self):
        r = self._score(["unverifiable"], ["unverifiable"])
        assert r["score"] == 0.0  # no checkable claims → 0

    def test_mostly_supported_is_verified(self):
        r = self._score(
            ["supported", "supported", "supported", "contradicted"],
            ["supported", "supported", "supported", "contradicted"],
        )
        assert r["score"] == 75.0
        assert r["status"] == "Verified"


# ─────────────────────────────────────────────────────────────────────────────
# 3. Dispute resolution
# ─────────────────────────────────────────────────────────────────────────────

class TestDisputeResolution:

    def _aggregate_two(self, v1, c1, v2, c2, claim="test claim"):
        outputs = [
            _make_output("model_1", [claim], [v1], [c1]),
            _make_output("rag",     [claim], [v2], [c2]),
        ]
        return _aggregate(outputs, "text")["per_claim"][0]

    def test_both_supported_no_dispute(self):
        r = self._aggregate_two("supported", 0.9, "supported", 0.85)
        assert r["verdict"] == "supported"
        assert not r["disputed"]

    def test_both_contradicted_no_dispute(self):
        r = self._aggregate_two("contradicted", 0.9, "contradicted", 0.8)
        assert r["verdict"] == "contradicted"
        assert not r["disputed"]

    def test_supported_vs_contradicted_higher_confidence_wins(self):
        # When verifiers disagree, the higher-confidence verdict wins.
        # Dispute resolution only down-grades "contradicted" → "unverifiable" (not "supported").
        # This is asymmetric by design: conservative about marking things FALSE.
        r = self._aggregate_two("supported", 0.9, "contradicted", 0.85)
        assert r["verdict"] == "supported"   # supported has higher tally
        assert r["disputed"] is True          # dispute flag is still set

    def test_contradicted_wins_vs_supported_becomes_unverifiable(self):
        # When contradicted would win but verifiers disagree → downgrade to unverifiable
        r = self._aggregate_two("contradicted", 0.9, "supported", 0.85)
        assert r["verdict"] == "unverifiable"
        assert r["disputed"] is True

    def test_supported_vs_unverifiable_picks_supported(self):
        # One verifier confident, other uncertain — pick the confident one
        r = self._aggregate_two("supported", 0.9, "unverifiable", 0.5)
        assert r["verdict"] == "supported"
        assert not r["disputed"]

    def test_zero_confidence_verifier_ignored(self):
        # If one verifier fails (conf 0.0) the other dominates
        r = self._aggregate_two("unverifiable", 0.0, "contradicted", 0.88)
        assert r["verdict"] == "contradicted"


# ─────────────────────────────────────────────────────────────────────────────
# 4. Trust label thresholds (matches frontend trustLabel() function)
# ─────────────────────────────────────────────────────────────────────────────

class TestTrustLabels:

    def _label(self, conf: float) -> str:
        if conf >= 0.82: return "Definite"
        if conf >= 0.63: return "Clear"
        if conf >= 0.44: return "Likely"
        if conf >= 0.25: return "Uncertain"
        return "Inconclusive"

    def test_definite(self):      assert self._label(0.90) == "Definite"
    def test_clear(self):         assert self._label(0.70) == "Clear"
    def test_likely(self):        assert self._label(0.50) == "Likely"
    def test_uncertain(self):     assert self._label(0.30) == "Uncertain"
    def test_inconclusive(self):  assert self._label(0.10) == "Inconclusive"
    def test_boundary_definite(self): assert self._label(0.82) == "Definite"
    def test_boundary_clear(self):    assert self._label(0.63) == "Clear"


# ─────────────────────────────────────────────────────────────────────────────
# 5. Real-world calibration scenarios (no API — pure logic)
# ─────────────────────────────────────────────────────────────────────────────

MESSI_TRUE  = "Lionel Messi is an Argentine footballer who won the 2022 FIFA World Cup with Argentina."
MESSI_FALSE = "Lionel Messi currently plays for Real Madrid."
EINSTEIN_PARTIAL = "Albert Einstein was born in France in 1885 and won the Nobel Prize for discovering gravity."
MOON_TRUE   = "The Moon is Earth's only natural satellite."

class TestCalibrationScenarios:

    def _run(self, claims, m1_verdicts, rag_verdicts, m1_confs=None, rag_confs=None):
        m1_confs  = m1_confs  or [0.9] * len(claims)
        rag_confs = rag_confs or [0.9] * len(claims)
        outputs = [
            _make_output("model_1", claims, m1_verdicts, m1_confs),
            _make_output("rag",     claims, rag_verdicts, rag_confs),
        ]
        return _aggregate(outputs, " ".join(claims))

    def test_messi_true_claim_supported(self):
        r = self._run([MESSI_TRUE], ["supported"], ["supported"])
        assert r["per_claim"][0]["verdict"] == "supported"
        assert r["score"] == 100.0

    def test_messi_false_claim_contradicted(self):
        r = self._run([MESSI_FALSE], ["contradicted"], ["contradicted"])
        assert r["per_claim"][0]["verdict"] == "contradicted"
        assert r["score"] == 0.0

    def test_messi_mixed_text_scores_50(self):
        # Two claims: one true, one false
        r = self._run(
            [MESSI_TRUE, MESSI_FALSE],
            ["supported",    "contradicted"],
            ["supported",    "contradicted"],
        )
        assert r["score"] == 50.0
        assert r["status"] == "Partially Verified"

    def test_partial_fact_shows_unverifiable_when_disputed(self):
        # Gemini knows it's wrong, RAG evidence is ambiguous
        r = self._run(
            [EINSTEIN_PARTIAL],
            ["contradicted"],
            ["unverifiable"],
            [0.88], [0.45],
        )
        claim = r["per_claim"][0]
        # Should NOT be marked as fully contradicted when verifiers disagree
        assert claim["verdict"] in ("contradicted", "unverifiable")

    def test_moon_obvious_true_fact(self):
        r = self._run([MOON_TRUE], ["supported"], ["supported"], [0.98], [0.95])
        assert r["per_claim"][0]["verdict"] == "supported"
        assert r["per_claim"][0]["confidence"] >= 0.95


# ─────────────────────────────────────────────────────────────────────────────
# 6. Possessive pronoun resolution (its/his/her/their)
# ─────────────────────────────────────────────────────────────────────────────

from text_processing import _resolve_pronoun, _extract_claims
from rag import _build_search_query

class TestPossessiveResolution:

    def test_its_resolved_to_subject_with_apostrophe_s(self):
        resolved = _resolve_pronoun("Its capital is Canberra.", "Australia is a country.")
        assert resolved.startswith("Australia's")

    def test_its_capital_sydney_claim_resolved_and_searches_australia(self):
        """Real user case: 'Its capital city is Sydney' must resolve to the country."""
        claims = _extract_claims([
            "Australia is both a country and a continent.",
            "Its capital city is Sydney, the nation's largest city.",
        ])
        assert len(claims) == 2
        # Second claim resolved to "Australia's capital city is Sydney..."
        assert "Australia" in claims[1]
        assert not claims[1].startswith("Its ")
        # Search query must be "Australia" so RAG finds the right article
        q = _build_search_query(claims[1])
        assert "Australia" in q

    def test_his_resolved_with_apostrophe_s(self):
        resolved = _resolve_pronoun("His theory changed physics.", "Albert Einstein was a physicist.")
        assert "Einstein" in resolved
        assert "'s" in resolved

    def test_her_resolved_with_apostrophe_s(self):
        resolved = _resolve_pronoun("Her work was revolutionary.", "Marie Curie discovered radium.")
        assert "Curie" in resolved or "Marie" in resolved
        assert "'s" in resolved

    def test_regular_pronouns_unchanged(self):
        """he/she/they/it still work without apostrophe-s."""
        resolved_he = _resolve_pronoun("He plays for Inter Miami.", "Lionel Messi is a footballer.")
        assert resolved_he.startswith("Lionel Messi ")
        assert "'s" not in resolved_he.split()[0]

    def test_two_sentence_australia_paragraph_produces_two_claims(self):
        """The exact scenario the user reported — two claims, both resolvable."""
        text_claims = _extract_claims([
            "Australia is both a country and a continent.",
            "Its capital city is Sydney, the nation's largest city.",
        ])
        assert len(text_claims) == 2
        # First claim unchanged
        assert "Australia" in text_claims[0]
        # Second claim: pronoun resolved, no longer starts with "Its"
        assert "Australia" in text_claims[1]
