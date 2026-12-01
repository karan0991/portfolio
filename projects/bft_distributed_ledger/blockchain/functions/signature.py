# rsa sign and verify

from functions.calculation import fast_mod_exp

def rsa_sign(hash_int: int, d: int, n: int) -> int:
    """generate rsa signature S = H^d mod n"""
    return fast_mod_exp(hash_int, d, n)

def rsa_verify(signature: int, hash_int: int, e: int, n: int) -> bool:
    """verify rsa signature: check S^e mod n == H"""
    recovered = fast_mod_exp(signature, e, n)
    return recovered == hash_int