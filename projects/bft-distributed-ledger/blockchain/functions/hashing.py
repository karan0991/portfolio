# sha-256 for inventory records

import hashlib
from storage.inventory import InventoryRecord

def serialize_record(record: InventoryRecord) -> str:
    """serialize record fields in fixed order"""
    return (
        f"{record.item_id}|{record.qty}|{record.price}"
        f"|{record.location}|{record.timestamp}|{record.origin_node_id}"
    )

def hash_record(record: InventoryRecord) -> str:
    """compute sha-256 digest, return hex"""
    data = serialize_record(record).encode("utf-8")
    return hashlib.sha256(data).hexdigest()

def hex_to_int(hash_hex: str) -> int:
    """convert hex string to int for rsa"""
    return int(hash_hex, 16)