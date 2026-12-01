"""
Scoring formula and status threshold tests — zero API calls.

Run with:  cd backend && python -m pytest tests/test_scoring.py -v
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
             "correction": None, "evidence": None, "evidence_source": None}
            for c, v, cf in zip(claims, verdicts, confs)
        ],
    }


def _score(m1_verdicts, rag_verdicts, confs_m1=None, confs_rag=None):
    n = max(len(m1_verdicts), len(rag_verdicts))
    claims = [f"claim_{i}" for i in range(n)]
    confs_m1  = confs_m1  or [0.9] * n
    confs_rag = confs_rag or [0.9] * n
    outputs = [
        _make_output("model_1", claims, m1_verdicts,  confs_m1),
        _make_output("rag",     claims, rag_verdicts, confs_rag),
    ]
    return _aggregate(outputs, "text")


# ─────────────────────────────────────────────────────────────────────────────
# 1. Score formula — unverifiable is neutral
# ─────────────────────────────────────────────────────────────────────────────

class TestScoreFormula:

    def test_all_supported_is_100(self):
        r = _score(["supported"] * 4, ["supported"] * 4)
        assert r["score"] == 100.0

    def test_all_contradicted_is_0(self):
        r = _score(["contradicted"] * 3, ["contradicted"] * 3)
        assert r["score"] == 0.0

    def test_all_unverifiable_is_0(self):
        # No checkable claims → 0
        r = _score(["unverifiable"] * 3, ["unverifiable"] * 3)
        assert r["score"] == 0.0

    def test_half_supported_half_contradicted_is_50(self):
        r = _score(["supported", "contradicted"], ["supported", "contradicted"])
        assert r["score"] == 50.0

    def test_one_supported_two_contradicted_is_33(self):
        r = _score(
            ["supported", "contradicted", "contradicted"],
            ["supported", "contradicted", "contradicted"],
        )
        assert r["score"] == pytest.approx(33.3, abs=0.2)

    def test_two_supported_one_contradicted_is_67(self):
        r = _score(
            ["supported", "supported", "contradicted"],
            ["supported", "supported", "contradicted"],
        )
        assert r["score"] == pytest.approx(66.7, abs=0.2)

    def test_three_supported_one_contradicted_is_75(self):
        r = _score(
            ["supported", "supported", "supported", "contradicted"],
            ["supported", "supported", "supported", "contradicted"],
        )
        assert r["score"] == 75.0

    def test_unverifiable_does_not_penalise_score(self):
        # 1 supported + 1 unverifiable → score is still 100% (unverifiable ignored)
        r = _score(["supported", "unverifiable"], ["supported", "unverifiable"])
        assert r["score"] == 100.0

    def test_unverifiable_mixed_with_supported_and_contradicted(self):
        # 2 supported, 1 contradicted, 1 unverifiable → 2/(2+1) = 66.7%
        r = _score(
            ["supported", "supported", "contradicted", "unverifiable"],
            ["supported", "supported", "contradicted", "unverifiable"],
        )
        assert r["score"] == pytest.approx(66.7, abs=0.2)

    def test_single_supported_is_100(self):
        r = _score(["supported"], ["supported"])
        assert r["score"] == 100.0

    def test_single_contradicted_is_0(self):
        r = _score(["contradicted"], ["contradicted"])
        assert r["score"] == 0.0

    def test_single_unverifiable_is_0(self):
        r = _score(["unverifiable"], ["unverifiable"])
        assert r["score"] == 0.0

    def test_nine_supported_one_contradicted_is_90(self):
        n = 9
        r = _score(
            ["supported"] * n + ["contradicted"],
            ["supported"] * n + ["contradicted"],
        )
        assert r["score"] == 90.0

    def test_score_rounded_to_one_decimal(self):
        # 2 supported, 3 contradicted → 2/5 = 40.0
        r = _score(
            ["supported", "supported", "contradicted", "contradicted", "contradicted"],
            ["supported", "supported", "contradicted", "contradicted", "contradicted"],
        )
        assert r["score"] == 40.0


# ─────────────────────────────────────────────────────────────────────────────
# 2. Status threshold boundaries (≥75 → Verified, ≥40 → Partially, else Unverified)
# ─────────────────────────────────────────────────────────────────────────────

class TestStatusThresholds:

    def test_100_is_verified(self):
        r = _score(["supported"], ["supported"])
        assert r["status"] == "Verified"

    def test_75_exactly_is_verified(self):
        r = _score(
            ["supported", "supported", "supported", "contradicted"],
            ["supported", "supported", "supported", "contradicted"],
        )
        assert r["score"] == 75.0
        assert r["status"] == "Verified"

    def test_74_is_partially_verified(self):
        # 3 supported, 1 unverifiable-turned-by-dispute-resolution, 1 contradicted
        # Use direct score check: 2 supported / 3 checkable = 66.7% → Partially Verified
        r = _score(
            ["supported", "supported", "contradicted"],
            ["supported", "supported", "contradicted"],
        )
        assert r["score"] == pytest.approx(66.7, abs=0.2)
        assert r["status"] == "Partially Verified"

    def test_50_is_partially_verified(self):
        r = _score(["supported", "contradicted"], ["supported", "contradicted"])
        assert r["score"] == 50.0
        assert r["status"] == "Partially Verified"

    def test_40_exactly_is_partially_verified(self):
        # 2 supported, 3 contradicted → 40.0
        r = _score(
            ["supported", "supported", "contradicted", "contradicted", "contradicted"],
            ["supported", "supported", "contradicted", "contradicted", "contradicted"],
        )
        assert r["score"] == 40.0
        assert r["status"] == "Partially Verified"

    def test_33_is_unverified(self):
        r = _score(
            ["supported", "contradicted", "contradicted"],
            ["supported", "contradicted", "contradicted"],
        )
        assert r["score"] == pytest.approx(33.3, abs=0.2)
        assert r["status"] == "Unverified"

    def test_0_is_unverified(self):
        r = _score(["contradicted"], ["contradicted"])
        assert r["status"] == "Unverified"

    def test_all_unverifiable_gives_unverified(self):
        r = _score(["unverifiable"] * 5, ["unverifiable"] * 5)
        assert r["status"] == "Unverified"

    def test_80_is_verified(self):
        # 4 supported, 1 contradicted → 80%
        r = _score(
            ["supported"] * 4 + ["contradicted"],
            ["supported"] * 4 + ["contradicted"],
        )
        assert r["score"] == 80.0
        assert r["status"] == "Verified"


# ─────────────────────────────────────────────────────────────────────────────
# 3. Edge cases — empty or degenerate inputs
# ─────────────────────────────────────────────────────────────────────────────

class TestScoringEdgeCases:

    def test_empty_outputs_gives_zero_score(self):
        result = _aggregate([], "some text")
        assert result["score"] == 0.0
        assert result["status"] == "Unverified"

    def test_empty_results_list_gives_zero(self):
        outputs = [{"verifier": "model_1", "results": []}]
        result = _aggregate(outputs, "text")
        assert result["score"] == 0.0

    def test_corrected_output_matches_generated_text(self):
        r = _score(["supported"], ["supported"])
        assert r["corrected_output"] == "text"

    def test_per_claim_count_matches_input(self):
        r = _score(
            ["supported", "contradicted", "unverifiable"],
            ["supported", "contradicted", "unverifiable"],
        )
        assert len(r["per_claim"]) == 3

    def test_score_uses_only_definitive_verdicts(self):
        # 5 claims: 2 supported, 1 contradicted, 2 unverifiable
        # Score = 2/(2+1) = 66.7% — unverifiable doesn't enter denominator
        r = _score(
            ["supported", "supported", "contradicted", "unverifiable", "unverifiable"],
            ["supported", "supported", "contradicted", "unverifiable", "unverifiable"],
        )
        assert r["score"] == pytest.approx(66.7, abs=0.2)
        assert r["status"] == "Partially Verified"

    def test_large_all_supported(self):
        n = 20
        r = _score(["supported"] * n, ["supported"] * n)
        assert r["score"] == 100.0
        assert r["status"] == "Verified"
        assert len(r["per_claim"]) == n

    def test_large_all_contradicted(self):
        n = 20
        r = _score(["contradicted"] * n, ["contradicted"] * n)
        assert r["score"] == 0.0
        assert r["status"] == "Unverified"

    def test_large_alternating(self):
        # 10 supported, 10 contradicted → 50%
        r = _score(
            (["supported", "contradicted"] * 10),
            (["supported", "contradicted"] * 10),
        )
        assert r["score"] == 50.0
        assert r["status"] == "Partially Verified"
