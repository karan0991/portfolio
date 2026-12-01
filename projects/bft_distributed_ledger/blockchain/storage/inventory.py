# data models

from dataclasses import dataclass

@dataclass
class InventoryRecord:
    item_id: str
    qty: int
    price: float
    location: str
    timestamp: str
    origin_node_id: str

@dataclass
class SignedRecord:
    record: InventoryRecord
    hash_hex: str
    signature_int: int
    origin_node_id: str