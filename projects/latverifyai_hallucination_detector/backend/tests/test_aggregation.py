"""
Aggregation logic tests — weighted voting, confidence, dispute resolution — zero API calls.

Run with:  cd backend && python -m pytest tests/test_aggregation.py -v
"""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest
from verification import _aggregate


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _make_output(verifier: str, claims: list[str], verdicts: list[str], confs: list[float]):
    return {
        "verifier": verifier,
        "results": [
            {"claim": c, "verdict": v, "confidence": cf,
             "correction": None, "evidence": "evidence text", "evidence_source": "Test"}
            for c, v, cf in zip(claims, verdicts, confs)
        ],
    }


def _agg(v1, c1, v2, c2, claim="test claim"):
    """Aggregate two verifier outputs for a single claim."""
    outputs = [
        _make_output("model_1", [claim], [v1], [c1]),
        _make_output("rag",     [claim], [v2], [c2]),
    ]
    return _aggregate(outputs, "text")["per_claim"][0]


def _agg_multi(claims, m1_pairs, rag_pairs):
    """m1_pairs / rag_pairs are lists of (verdict, conf)."""
    outputs = [
        _make_output("model_1", claims, [p[0] for p in m1_pairs],  [p[1] for p in m1_pairs]),
        _make_output("rag",     claims, [p[0] for p in rag_pairs], [p[1] for p in rag_pairs]),
    ]
    return _aggregate(outputs, "text")


# ─────────────────────────────────────────────────────────────────────────────
# 1. Verdict selection — agreement cases
# ─────────────────────────────────────────────────────────────────────────────

class TestVerdictAgreement:

    def test_both_supported(self):
        r = _agg("supported", 0.9, "supported", 0.8)
        assert r["verdict"] == "supported"

    def test_both_contradicted(self):
        r = _agg("contradicted", 0.85, "contradicted", 0.75)
        assert r["verdict"] == "contradicted"

    def test_both_unverifiable(self):
        r = _agg("unverifiable", 0.6, "unverifiable", 0.5)
        assert r["verdict"] == "unverifiable"

    def test_no_dispute_when_agreement(self):
        r = _agg("supported", 0.9, "supported", 0.8)
        assert not r["disputed"]

    def test_agreement_contradicted_no_dispute(self):
        r = _agg("contradicted", 0.9, "contradicted", 0.7)
        assert not r["disputed"]


# ─────────────────────────────────────────────────────────────────────────────
# 2. Dispute resolution — asymmetric behaviour
# ─────────────────────────────────────────────────────────────────────────────

class TestDisputeResolution:

    def test_supported_wins_dispute_stays_supported(self):
        # supported(0.9) vs contradicted(0.85) → supported wins (higher tally)
        r = _agg("supported", 0.9, "contradicted", 0.85)
        assert r["verdict"] == "supported"
        assert r["disputed"] is True

    def test_contradicted_winner_downgraded_to_unverifiable(self):
        # contradicted(0.9) vs supported(0.85) → contradiction wins in tally
        # but dispute resolution MUST downgrade it to unverifiable
        r = _agg("contradicted", 0.9, "supported", 0.85)
        assert r["verdict"] == "unverifiable"
        assert r["disputed"] is True

    def test_supported_vs_unverifiable_picks_supported(self):
        r = _agg("supported", 0.85, "unverifiable", 0.4)
        assert r["verdict"] == "supported"
        assert not r["disputed"]

    def test_contradicted_vs_unverifiable_picks_contradicted(self):
        r = _agg("contradicted", 0.88, "unverifiable", 0.3)
        assert r["verdict"] == "contradicted"
        assert not r["disputed"]

    def test_dispute_flag_false_when_no_contradiction_in_verifiers(self):
        r = _agg("supported", 0.9, "unverifiable", 0.6)
        assert not r["disputed"]

    def test_symmetric_tie_supported_wins_over_contradicted(self):
        # Equal confidence: supported(0.8) vs contradicted(0.8)
        # Tally: supported=0.8, contradicted=0.8 → tie broken by dict ordering
        # After dispute resolution: contradicted→unverifiable when disputed
        r = _agg("supported", 0.8, "contradicted", 0.8)
        assert r["verdict"] in ("supported", "unverifiable")
        assert r["disputed"] is True


# ─────────────────────────────────────────────────────────────────────────────
# 3. Confidence calculation (winning_weight formula)
# ─────────────────────────────────────────────────────────────────────────────

class TestConfidenceCalculation:

    def test_confidence_when_both_agree_is_average(self):
        # Both say "supported": 0.9 and 0.7 → tally=1.6, weight=2 → conf=0.8
        r = _agg("supported", 0.9, "supported", 0.7)
        assert r["confidence"] == pytest.approx(0.8, abs=0.01)

    def test_confidence_when_both_contradicted(self):
        r = _agg("contradicted", 0.8, "contradicted", 0.6)
        assert r["confidence"] == pytest.approx(0.7, abs=0.01)

    def test_confidence_of_winner_excludes_loser_weight(self):
        # supported(0.9) vs contradicted(0.85) → supported wins
        # winning_weight = 1 (only model_1's weight), tally[supported] = 0.9
        # conf = 0.9 / 1 = 0.9
        r = _agg("supported", 0.9, "contradicted", 0.85)
        assert r["confidence"] == pytest.approx(0.9, abs=0.01)

    def test_confidence_clamped_to_valid_range(self):
        r = _agg("supported", 1.0, "supported", 1.0)
        assert 0.0 <= r["confidence"] <= 1.0

    def test_confidence_not_negative(self):
        r = _agg("unverifiable", 0.0, "contradicted", 0.5)
        assert r["confidence"] >= 0.0

    def test_confidence_when_one_verifier_zero(self):
        # zero-conf verifier ignored in tally
        r = _agg("unverifiable", 0.0, "supported", 0.8)
        assert r["verdict"] == "supported"
        assert r["confidence"] == pytest.approx(0.8, abs=0.01)


# ─────────────────────────────────────────────────────────────────────────────
# 4. Zero-confidence verifier is ignored
# ─────────────────────────────────────────────────────────────────────────────

class TestZeroConfidenceIgnored:

    def test_zero_conf_model_1_defers_to_rag(self):
        r = _agg("unverifiable", 0.0, "supported", 0.85)
        assert r["verdict"] == "supported"

    def test_zero_conf_rag_defers_to_model_1(self):
        r = _agg("contradicted", 0.82, "unverifiable", 0.0)
        assert r["verdict"] == "contradicted"

    def test_both_zero_conf_gives_unverifiable(self):
        r = _agg("unverifiable", 0.0, "unverifiable", 0.0)
        assert r["verdict"] == "unverifiable"

    def test_zero_conf_supported_still_triggers_dispute(self):
        # Dispute flag looks at all verdicts regardless of confidence.
        # contradicted(0.88) vs supported(0.0) → "supported" appears in verifier_verdicts
        # → disputed=True → contradicted downgraded to unverifiable (conservative)
        r = _agg("contradicted", 0.88, "supported", 0.0)
        assert r["verdict"] == "unverifiable"
        assert r["disputed"] is True

    def test_zero_conf_unverifiable_vs_contradicted_picks_contradicted(self):
        r = _agg("unverifiable", 0.0, "contradicted", 0.88)
        assert r["verdict"] == "contradicted"


# ─────────────────────────────────────────────────────────────────────────────
# 5. Per-claim breakdown structure
# ─────────────────────────────────────────────────────────────────────────────

class TestBreakdownStructure:

    def test_breakdown_has_two_entries(self):
        r = _agg("supported", 0.9, "supported", 0.8)
        assert len(r["breakdown"]) == 2

    def test_breakdown_verifier_names_are_labels(self):
        r = _agg("supported", 0.9, "supported", 0.8)
        names = {b["verifier"] for b in r["breakdown"]}
        # Labels come from _VERIFIER_LABELS mapping
        assert "Gemini AI (parametric knowledge)" in names
        assert "RAG — Wikipedia / Wikidata + Gemini" in names

    def test_breakdown_has_required_keys(self):
        r = _agg("supported", 0.9, "supported", 0.8)
        for b in r["breakdown"]:
            assert "verifier" in b
            assert "verdict" in b
            assert "confidence" in b
            assert "evidence" in b
            assert "source" in b

    def test_per_claim_has_required_keys(self):
        r = _agg("supported", 0.9, "contradicted", 0.85)
        assert "claim" in r
        assert "verdict" in r
        assert "confidence" in r
        assert "disputed" in r
        assert "breakdown" in r

    def test_claim_text_preserved_in_per_claim(self):
        r = _agg("supported", 0.9, "supported", 0.8, claim="Albert Einstein was born in Germany.")
        assert r["claim"] == "Albert Einstein was born in Germany."


# ─────────────────────────────────────────────────────────────────────────────
# 6. Multi-claim aggregation
# ─────────────────────────────────────────────────────────────────────────────

class TestMultiClaimAggregation:

    def test_three_claims_all_produced(self):
        result = _agg_multi(
            ["c1", "c2", "c3"],
            [("supported", 0.9), ("contradicted", 0.8), ("unverifiable", 0.5)],
            [("supported", 0.85), ("contradicted", 0.75), ("unverifiable", 0.6)],
        )
        assert len(result["per_claim"]) == 3

    def test_verdicts_correct_per_claim(self):
        result = _agg_multi(
            ["c1", "c2", "c3"],
            [("supported", 0.9), ("contradicted", 0.9), ("unverifiable", 0.7)],
            [("supported", 0.85), ("contradicted", 0.85), ("unverifiable", 0.6)],
        )
        assert result["per_claim"][0]["verdict"] == "supported"
        assert result["per_claim"][1]["verdict"] == "contradicted"
        assert result["per_claim"][2]["verdict"] == "unverifiable"

    def test_mixed_dispute_and_agreement_multi_claim(self):
        result = _agg_multi(
            ["c1", "c2"],
            [("supported", 0.9), ("contradicted", 0.88)],
            [("supported", 0.85), ("supported", 0.82)],
        )
        # c1: both supported → supported, no dispute
        assert result["per_claim"][0]["verdict"] == "supported"
        assert not result["per_claim"][0]["disputed"]
        # c2: contradicted(0.88) vs supported(0.82) → disputed
        # contradicted is winner but loses to dispute resolution → unverifiable
        assert result["per_claim"][1]["verdict"] == "unverifiable"
        assert result["per_claim"][1]["disputed"] is True

    def test_score_aggregates_correctly_over_multiple_claims(self):
        # c1: supported, c2: contradicted, c3: unverifiable → score = 1/2 = 50%
        result = _agg_multi(
            ["c1", "c2", "c3"],
            [("supported", 0.9), ("contradicted", 0.9), ("unverifiable", 0.6)],
            [("supported", 0.85), ("contradicted", 0.85), ("unverifiable", 0.6)],
        )
        assert result["score"] == 50.0


# ─────────────────────────────────────────────────────────────────────────────
# 7. Real-world scenarios
# ─────────────────────────────────────────────────────────────────────────────

class TestRealWorldScenarios:

    def test_messi_world_cup_true(self):
        """Messi winning the 2022 World Cup — both verifiers agree."""
        r = _agg("supported", 0.97, "supported", 0.93,
                 claim="Lionel Messi won the 2022 FIFA World Cup with Argentina.")
        assert r["verdict"] == "supported"
        assert r["confidence"] >= 0.90
        assert not r["disputed"]

    def test_messi_real_madrid_false(self):
        """Messi plays for Real Madrid — both verifiers should contradict."""
        r = _agg("contradicted", 0.95, "contradicted", 0.90,
                 claim="Lionel Messi currently plays for Real Madrid.")
        assert r["verdict"] == "contradicted"
        assert r["confidence"] >= 0.85
        assert not r["disputed"]

    def test_moon_trivially_true(self):
        r = _agg("supported", 0.99, "supported", 0.97,
                 claim="The Moon is Earth's only natural satellite.")
        assert r["verdict"] == "supported"
        assert r["confidence"] >= 0.95

    def test_einstein_partial_fact_disputed(self):
        """Einstein born in France — Gemini contradicts, RAG is uncertain."""
        r = _agg("contradicted", 0.88, "unverifiable", 0.45,
                 claim="Albert Einstein was born in France in 1885.")
        assert r["verdict"] in ("contradicted", "unverifiable")
        # Confidence should not be extremely high given RAG uncertainty
        assert r["confidence"] <= 0.95

    def test_high_confidence_agreement_reflects_in_output(self):
        r = _agg("supported", 0.99, "supported", 0.98)
        assert r["confidence"] >= 0.95

    def test_very_low_confidence_verifiers(self):
        r = _agg("supported", 0.11, "supported", 0.09)
        assert r["verdict"] == "supported"
        assert r["confidence"] < 0.3
