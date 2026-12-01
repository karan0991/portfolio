# threshold-based consensus (pbft-inspired)

import random
from typing import Dict, List
from storage.inventory import SignedRecord
from configs.keys import NODE_KEYS
from functions.signature import rsa_verify
from functions.hashing import hash_record, hex_to_int
from storage.file_storage import append_record_to_ledger

def run_consensus_on_signed_record(
    signed: SignedRecord,
    threshold: int = 3,
    reject_count: int = 0,
) -> bool:
    """run consensus: each node verifies sig, votes accept/reject.
    passes if enough accepts and rejections < threshold.
    """
    origin_id   = signed.origin_node_id
    origin_keys = NODE_KEYS[origin_id]

    # pick some nodes to reject
    all_node_ids = list(NODE_KEYS.keys())
    rejecting_nodes: List[str] = []
    if reject_count > 0:
        rejecting_nodes = random.sample(all_node_ids, min(reject_count, len(all_node_ids)))

    if rejecting_nodes:
        print(f"\n  [SIM] Nodes rejecting: {rejecting_nodes}")

    votes: Dict[str, bool] = {}
    for node_id in NODE_KEYS.keys():
        if node_id in rejecting_nodes:
            votes[node_id] = False
            print(f"  [{node_id}] BYZANTINE -- REJECT")
            continue

        # hash locally, verify signature
        local_hash_hex = hash_record(signed.record)
        local_hash_int = hex_to_int(local_hash_hex)

        ok = rsa_verify(
            signed.signature_int,
            local_hash_int,
            origin_keys["e"],
            origin_keys["n"],
        )
        votes[node_id] = ok
        print(f"  [{node_id}] hashed record, verified sig: {'ACCEPT' if ok else 'REJECT'}")

    accept_count = sum(1 for v in votes.values() if v)
    reject_actual = sum(1 for v in votes.values() if not v)
    print(f"\n  Votes — ACCEPT: {accept_count} / {len(votes)}  |  REJECT: {reject_actual}  |  Threshold: {threshold}")

    # pass if enough accepts and rejections < threshold
    if accept_count >= threshold and reject_actual < threshold:
        print("  Consensus: ACCEPT — committed to all ledgers.")
        for node_id in NODE_KEYS.keys():
            append_record_to_ledger(node_id, signed.record)
        return True
    elif accept_count >= threshold:
        print("  Consensus: REJECT — enough accepts but too many rejections.")
        return False
    else:
        print("  Consensus: REJECT — not enough accepts.")
        return False

def run_consensus_tamper_demo(signed: SignedRecord, threshold: int = 3) -> bool:
    """corrupt signature and show consensus rejects it"""
    print("\n  [TAMPER DEMO] Corrupting signature...")
    tampered_sig = signed.signature_int ^ 1
    from storage.inventory import SignedRecord as SR
    tampered = SR(
        record=signed.record,
        hash_hex=signed.hash_hex,
        signature_int=tampered_sig,
        origin_node_id=signed.origin_node_id,
    )
    return run_consensus_on_signed_record(tampered, threshold, reject_count=0)