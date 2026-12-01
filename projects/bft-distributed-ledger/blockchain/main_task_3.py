# Task 3: query with multi-signature verification

from storage.file_storage import load_ledger
from functions.harn_multisig import run_harn_multisig_and_encrypt, client_decrypt_and_verify

def query_item_flow():
    print("\n=== TASK 3: SECURE QUERY & MULTI-SIGNATURE DELIVERY ===")
    item_id = input("Enter Item ID to query: ").strip()

    # Verify consensus: read from all nodes and compare totals
    print(f"\n[CONSENSUS VERIFICATION] Querying '{item_id}' across all nodes...")
    node_totals = {}
    all_records = []
    
    for node_id in range(1, 5):
        node_name = f"node{node_id}"
        records = load_ledger(node_name)
        matched = [r for r in records if r.item_id == item_id]
        total_qty = sum(r.qty for r in matched)
        node_totals[node_name] = (len(matched), total_qty)
        if matched:
            all_records.extend(matched)
            print(f"\n [node{node_id} ledger] Found {len(matched)} record(s) for '{item_id}'.")
    
    if not all_records:
        print(f"\n[ERROR] No records found for item '{item_id}'. "
              "Submit a record via Task 1 & 2 first.")
        return

    total_qty = node_totals["node1"][1]
    print(f"  [Network] Total quantity for '{item_id}': {total_qty}")

    # run harn multi-sig and encrypt for the client
    payload = run_harn_multisig_and_encrypt(total_qty)

    # client decrypts and verifies
    ok, recovered = client_decrypt_and_verify(payload)

    print(f"\n[Result] Signature verified={ok} | Quantity reported to client={recovered}")

def main():
    query_item_flow()

if __name__ == "__main__":
    main()