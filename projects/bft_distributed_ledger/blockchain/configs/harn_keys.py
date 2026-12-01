# harn ibms cryptographic parameters

from functions.calculation import compute_rsa_from_p_q_e, fast_mod_exp

# pkg master keys
PKG_P = 1004162036461488639338597000466705179253226703
PKG_Q = 950133741151267522116252385927940618264103623
PKG_E = 973028207197278907211
_pkg  = compute_rsa_from_p_q_e(PKG_P, PKG_Q, PKG_E)
PKG_N = _pkg["n"]
PKG_D = _pkg["d"]

# user (procurement officer) rsa keys
USR_P = 1080954735722463992988394149602856332100628417
USR_Q = 1158106283320086444890911863299879973542293243
USR_E = 106506253943651610547613
_usr  = compute_rsa_from_p_q_e(USR_P, USR_Q, USR_E)
USR_N = _usr["n"]
USR_D = _usr["d"]

# node identities and nonces
NODES = {
    "node1": {"id": 126, "k": 621},
    "node2": {"id": 127, "k": 721},
    "node3": {"id": 128, "k": 821},
    "node4": {"id": 129, "k": 921},
}

def _compute_node_secrets():
    """pkg issues each node its secret: s_i = ID_i^d mod N"""
    for data in NODES.values():
        data["secret_s"] = fast_mod_exp(data["id"], PKG_D, PKG_N)

_compute_node_secrets()