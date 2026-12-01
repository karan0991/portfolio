# harn identity-based multi-signature scheme

import copy
import hashlib
from functions.calculation import fast_mod_exp
from configs.harn_keys import PKG_N, PKG_E, NODES, USR_E, USR_N, USR_D

def hash_message(result_int: int) -> int:
    """sha-256 digest of the query result"""
    msg_bytes = str(result_int).encode("utf-8")
    return int(hashlib.sha256(msg_bytes).hexdigest(), 16)

def run_harn_multisig_and_encrypt(result_int: int) -> dict:
    """run harn ibms across all nodes, encrypt result, return payload"""
    print("\n--- INITIATING HARN IBMS FOR QUERY RESULT ---")

    # deep copy to avoid mutating global config
    nodes = copy.deepcopy(NODES)

    # hash the quantity
    message_hash = hash_message(result_int)
    print(f"  [Hash] SHA-256( \"{result_int}\" ) = {hex(message_hash)}")

    # phase 1: each node generates commitment r_i = k_i^e mod N
    for name, data in nodes.items():
        data["commit_r"] = fast_mod_exp(data["k"], PKG_E, PKG_N)
        print(f"  [{name}] Commitment r_i = k^e mod N = {data['commit_r']}")

    # aggregate R
    global_R = 1
    for data in nodes.values():
        global_R = (global_R * data["commit_r"]) % PKG_N
    print(f"\n  [Network] Aggregated R = {global_R}")

    # phase 2: each node computes partial signature S_i = s_i * k_i^H mod N
    for name, data in nodes.items():
        k_to_H = fast_mod_exp(data["k"], message_hash, PKG_N)
        data["partial_S"] = (data["secret_s"] * k_to_H) % PKG_N
        print(f"  [{name}] Partial S_i computed.")

    # aggregate S
    final_S = 1
    for data in nodes.values():
        final_S = (final_S * data["partial_S"]) % PKG_N
    print(f"\n  [Combiner] Aggregated S = {final_S}")

    # encrypt result under user's rsa public key
    print("\n--- SECURE RESPONSE DELIVERY ---")
    ciphertext = fast_mod_exp(result_int, USR_E, USR_N)
    print(f"  [Network] Ciphertext = {ciphertext}")

    return {
        "ciphertext": ciphertext,
        "R": global_R,
        "S": final_S,
        "message_hash": message_hash,
    }

def client_decrypt_and_verify(payload: dict):
    """client side: decrypt and verify the multi-signature"""
    ciphertext    = payload["ciphertext"]
    R             = payload["R"]
    S             = payload["S"]
    message_hash  = payload["message_hash"]

    print("\n--- CLIENT: DECRYPTION & VERIFICATION ---")

    # decrypt to recover quantity
    recovered = fast_mod_exp(ciphertext, USR_D, USR_N)
    print(f"  [Client] Decrypted quantity: {recovered}")

    # verify harn multi-signature
    print("\n  [Client] Verifying Harn multi-signature...")
    left = fast_mod_exp(S, PKG_E, PKG_N)

    product_ids = 1
    for data in NODES.values():
        product_ids = (product_ids * data["id"]) % PKG_N

    R_to_H = fast_mod_exp(R, message_hash, PKG_N)
    right  = (product_ids * R_to_H) % PKG_N

    print(f"  Left  side  S^e mod N          = {left}")
    print(f"  Right side  (Prod(ID_i))*R^H mod N  = {right}")

    if left == right:
        print("\n  [SUCCESS] Multi-signature verified.")
        return True, recovered
    else:
        print("\n  [FAILURE] Verification failed.")
        return False, recovered