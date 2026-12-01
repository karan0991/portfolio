# BFT Distributed Inventory Ledger & Harn Multi-Signature System

4-node Byzantine Fault-Tolerant distributed ledger and identity-based cryptographic protocol implemented in pure Python 3.11+ standard library (zero external crypto packages).

## Highlights
- **Custom RSA Primitives (`blockchain/functions/calculation.py`):** Extended Euclidean modular inverse (`modinv`) and square-and-multiply modular exponentiation (`fast_mod_exp`).
- **BFT Consensus (`blockchain/consensus/consensus.py`):** Tolerates `f = 1` Byzantine fault across `n = 4` replicated JSON ledgers (`n >= 3f + 1`, 3/4 quorum), rejecting forged/tampered node proposals.
- **Harn IBMS (`blockchain/functions/harn_multisig.py`):** Identity-Based Multi-Signature `(R, S)` aggregation and RSA-encrypted inventory query delivery.
- **Architecture Report:** `bft_distributed_ledger_report.pdf`

## Run
```bash
cd blockchain
python main.py
```
