# rsa math without external libraries

def gcd(a, b):
    while b:
        a, b = b, a % b
    return a

def modinv(e, phi):
    """modular inverse via extended euclidean"""
    def extended_gcd(a, b):
        if a == 0:
            return b, 0, 1
        gcd_val, x1, y1 = extended_gcd(b % a, a)
        x = y1 - (b // a) * x1
        y = x1
        return gcd_val, x, y

    gcd_val, x, _ = extended_gcd(e, phi)
    if gcd_val != 1:
        raise ValueError("e and phi are not coprime")
    return x % phi

def compute_rsa_from_p_q_e(p: int, q: int, e: int) -> dict:
    """compute rsa n, e, d from primes p, q and exponent e"""
    n = p * q
    phi = (p - 1) * (q - 1)
    d = modinv(e, phi)
    return {"n": n, "e": e, "d": d}

def fast_mod_exp(base: int, exp: int, mod: int) -> int:
    """square-and-multiply for modular exponentiation"""
    result = 1
    base %= mod
    while exp > 0:
        if exp & 1:
            result = (result * base) % mod
        base = (base * base) % mod
        exp >>= 1
    return result