# json file storage for ledgers

import json
from pathlib import Path
from typing import List, Dict
from storage.inventory import InventoryRecord

BASE_DIR    = Path(__file__).resolve().parent.parent
LEDGER_DIR  = BASE_DIR / "ledgers"
LEDGER_DIR.mkdir(exist_ok=True)

# all 4 nodes
ALL_NODE_IDS = ["node1", "node2", "node3", "node4"]

def ledger_path(node_id: str) -> Path:
    return LEDGER_DIR / f"{node_id}_ledger.json"

def load_ledger(node_id: str) -> List[InventoryRecord]:
    path = ledger_path(node_id)
    if not path.exists():
        return []
    data = json.loads(path.read_text())
    return [InventoryRecord(**r) for r in data]

def save_ledger(node_id: str, records: List[InventoryRecord]) -> None:
    path = ledger_path(node_id)
    path.write_text(json.dumps([vars(r) for r in records], indent=2))

def append_record_to_ledger(node_id: str, record: InventoryRecord) -> None:
    records = load_ledger(node_id)

    # don't add twice
    record_key = f"{record.item_id}|{record.qty}|{record.price}|{record.location}"
    for existing in records:
        existing_key = f"{existing.item_id}|{existing.qty}|{existing.price}|{existing.location}"
        if record_key == existing_key:
            return

    records.append(record)
    save_ledger(node_id, records)

def load_all_ledgers() -> Dict[str, List[InventoryRecord]]:
    return {node_id: load_ledger(node_id) for node_id in ALL_NODE_IDS}