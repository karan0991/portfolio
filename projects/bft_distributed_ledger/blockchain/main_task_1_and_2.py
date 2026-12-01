# Tasks 1 and 2: digital signature + consensus

from datetime import datetime
from storage.inventory import InventoryRecord, SignedRecord
from configs.keys import get_all_nodes
from functions.signature import rsa_sign, rsa_verify
from functions.hashing import hash_record, hex_to_int
from consensus.consensus import run_consensus_on_signed_record, run_consensus_tamper_demo
from storage.file_storage import load_all_ledgers

def create_and_sign_record():
    origin_id = input("Origin Node ID (node1 / node2 / node3 / node4): ").strip()
    all_nodes = get_all_nodes()
    if origin_id not in all_nodes:
        print(f"[ERROR] Unknown node '{origin_id}'.")
        return

    origin_keys = all_nodes[origin_id]

    item_id  = input("Item ID       : ").strip()
    if not item_id:
        print("[ERROR] Item ID cannot be empty. Aborting.")
        return
    try:
        qty   = int(input("Quantity      : ").strip())
        price = float(input("Price         : ").strip())
    except ValueError:
        print("[ERROR] Quantity must be an integer and Price must be a number.")
        return

    location = input("Location      : ").strip()
    ts       = datetime.now().isoformat()

    record = InventoryRecord(
        item_id=item_id,
        qty=qty,
        price=price,
        location=location,
        timestamp=ts,
        origin_node_id=origin_id,
    )
    print(f"\n[{origin_id}] New record created: {record}")

    hash_hex = hash_record(record)
    hash_int = hex_to_int(hash_hex)
    print(f"[{origin_id}] SHA-256 hash (hex): {hash_hex}")
    print(f"[{origin_id}] SHA-256 hash (int): {hash_int}")

    signature = rsa_sign(hash_int, origin_keys["d"], origin_keys["n"])
    print(f"[{origin_id}] RSA Signature: {signature}")

    signed = SignedRecord(
        record=record,
        hash_hex=hash_hex,
        signature_int=signature,
        origin_node_id=origin_id,
    )

    return signed,hash_int,origin_keys

def task1_and_2_demo():
    all_nodes = get_all_nodes()

    print("\n=== TASK 1 & 2: SECURE RECORD SUBMISSION ===")
    signed,hash_int,origin_keys = create_and_sign_record()
    # each node verifies
    print("\n=== TASK 1: SIGNATURE VERIFICATION AT ALL NODES ===")
    for node_id in all_nodes:
        ok = rsa_verify(
            signed.signature_int,
            hash_int,
            origin_keys["e"],
            origin_keys["n"],
        )
        print(f"  [{node_id}] Signature valid: {'True' if ok else 'False'}")

    # run consensus
    print("\n=== TASK 2: CONSENSUS PROTOCOL (threshold = 3/4) ===")
    accepted = run_consensus_on_signed_record(signed, threshold=3)

    if accepted:
        print("\n=== LEDGER STATE AFTER CONSENSUS ===")
        ledgers = load_all_ledgers()
        for node_id, records in ledgers.items():
            print(f"  {node_id}: {len(records)} record(s) stored.")
    else:
        print("\n  Record was rejected — no ledgers updated.")

    run_demo = input("\nRun demo? (y/n): ").strip().lower()
    if run_demo == "y":
        demo_signed,_,_ = create_and_sign_record()
        
        while True:
            print("\n=== DEMO CASES ===")
            print("  1) Case 1/2: threshold=3, 2 nodes reject → 2 accept, FAILS")
            print("  2) Case 1/3: threshold=3, 1 node reject → 3 accept, PASSES")
            print("  3) Exit demos")
            demo_choice = input("\nChoose demo case (1/2/3): ").strip().lower()

            if demo_choice == "1":
                print("\n=== DEMO CASE 1/2: threshold=3, 2 nodes reject ===")
                run_consensus_on_signed_record(demo_signed, threshold=3, reject_count=2)
            elif demo_choice == "2":
                print("\n=== DEMO CASE 1/3: threshold=3, 1 node reject ===")
                run_consensus_on_signed_record(demo_signed, threshold=3, reject_count=1)
            elif demo_choice == "3":
                break
            else:
                print("[!] Invalid choice. Please enter 1, 2, or 3.")
  

def main():
    task1_and_2_demo()

if __name__ == "__main__":
    main()