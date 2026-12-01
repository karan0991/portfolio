"""
Shared types for the verification pipeline.
"""

from typing import TypedDict, Literal

Verdict = Literal["supported", "contradicted", "unverifiable"]


class VerifierResult(TypedDict):
    verifier: str
    verdict: Verdict
    confidence: float
    evidence: str | None
    source: str | None


class ClaimVerification(TypedDict):
    claim: str
    verdict: Verdict
    confidence: float
    correction: str | None
    evidence: str | None
    evidence_source: str | None
    breakdown: list[VerifierResult]
    disputed: bool


class _VerifierOutput(TypedDict):
    verifier: str
    results: list[ClaimVerification]


class VerificationResult(TypedDict):
    per_claim: list[ClaimVerification]
    score: float
    status: str
    corrected_output: str
    report: str
