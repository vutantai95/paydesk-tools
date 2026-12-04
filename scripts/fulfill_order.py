"""Automated on-chain BSC (BEP20) payment verifier & ECDSA P-256 License Key issuer for PayDesk Studio.

Security guarantees:
- Signs Pro keys with asymmetric NIST P-256 ECDSA (SHA-256, IEEE P1363 64-byte signature) using
  `PAYDESK_ECDSA_PRIV_HEX` stored strictly inside GitHub Actions Secrets.
- Public browser JS (`web/assets/license.js`) embeds only the Public Key JWK — keys cannot be forged via DevTools.
- Scans closed `order` issues before issuing any key to block TxHash replay attacks.
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import re
import secrets
import subprocess
import urllib.request

REPO = os.environ.get("GITHUB_REPOSITORY", "vutantai95/paydesk-tools")
WALLET = "0x321aB75edeDc33670A886f48Bf0DB886b8fff7cB"
USDT_BEP20 = "0x55d398326f99059fF775485246999027B3197955".lower()
TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
BSC_RPCS = [
    "https://bsc-dataseed.binance.org/",
    "https://bsc-dataseed1.defibit.io/",
    "https://bsc-dataseed1.ninicoin.io/",
]

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
TX_RE = re.compile(r"0x[a-fA-F0-9]{64}")

# NIST P-256 curve parameters
P = 0xFFFFFFFF00000001000000000000000000000000FFFFFFFFFFFFFFFFFFFFFFFF
A = P - 3
N = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551
G = (
    0x6B17D1F2E12C4247F8BCE6E563A440F277037D812DEB33A0F4A13945D898C296,
    0x4FE342E2FE1A7F9B8EE7EB4A7C0F9E162BCE33576B315ECECBB6406837BF51F5,
)


def _point_add(p1: tuple[int, int] | None, p2: tuple[int, int] | None) -> tuple[int, int] | None:
    if p1 is None:
        return p2
    if p2 is None:
        return p1
    x1, y1 = p1
    x2, y2 = p2
    if x1 == x2 and (y1 + y2) % P == 0:
        return None
    if p1 == p2:
        lam = ((3 * x1 * x1 + A) * pow(2 * y1, -1, P)) % P
    else:
        lam = ((y2 - y1) * pow(x2 - x1, -1, P)) % P
    x3 = (lam * lam - x1 - x2) % P
    y3 = (lam * (x1 - x3) - y1) % P
    return (x3, y3)


def _scalar_mul(k: int, point: tuple[int, int]) -> tuple[int, int] | None:
    result = None
    addend: tuple[int, int] | None = point
    k = k % N
    while k:
        if k & 1:
            result = _point_add(result, addend)
        addend = _point_add(addend, addend)
        k >>= 1
    return result


def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def derive_public_jwk(d_hex: str) -> dict:
    pub = _scalar_mul(int(d_hex, 16), G)
    assert pub is not None
    return {
        "kty": "EC",
        "crv": "P-256",
        "x": _b64url(pub[0].to_bytes(32, "big")),
        "y": _b64url(pub[1].to_bytes(32, "big")),
        "ext": True,
    }


def sign_p256_p1363(message: bytes, d_hex: str) -> bytes:
    d = int(d_hex, 16)
    z = int.from_bytes(hashlib.sha256(message).digest(), "big")
    while True:
        k = secrets.randbelow(N - 1) + 1
        pt = _scalar_mul(k, G)
        if pt is None:
            continue
        r = pt[0] % N
        if r == 0:
            continue
        s = (pow(k, -1, N) * (z + r * d)) % N
        if s == 0:
            continue
        return r.to_bytes(32, "big") + s.to_bytes(32, "big")


def generate_key(prefix: str, d_hex: str | None = None) -> str:
    priv = (d_hex or os.environ.get("PAYDESK_ECDSA_PRIV_HEX", "")).strip()
    if not priv:
        raise RuntimeError("Missing PAYDESK_ECDSA_PRIV_HEX secret for ECDSA P-256 key signing.")
    token_id = "".join(secrets.choice(ALPHABET) for _ in range(8))
    body = f"PD2.{prefix.strip().upper()}.{token_id}"
    sig = sign_p256_p1363(body.encode("ascii"), priv)
    return f"{body}.{_b64url(sig)}"


def rpc_call(method: str, params: list) -> dict:
    payload = json.dumps({"jsonrpc": "2.0", "method": method, "params": params, "id": 1}).encode()
    for url in BSC_RPCS:
        try:
            req = urllib.request.Request(
                url,
                data=payload,
                headers={"Content-Type": "application/json", "User-Agent": "PayDeskVerifier/2.0"},
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                return json.loads(resp.read().decode())
        except Exception:
            continue
    return {}


def verify_bsc_tx(tx_hash: str, min_usdt: float) -> dict:
    receipt = rpc_call("eth_getTransactionReceipt", [tx_hash]).get("result")
    if not receipt or receipt.get("status") != "0x1":
        return {"ok": False}

    target = WALLET.lower().replace("0x", "")
    for log in receipt.get("logs", []):
        if (log.get("address") or "").lower() != USDT_BEP20:
            continue
        topics = [t.lower() for t in log.get("topics", [])]
        if len(topics) >= 3 and topics[0] == TRANSFER_TOPIC and topics[2][-40:] == target:
            amount = int(log.get("data", "0x0"), 16) / 1e18
            if amount >= min_usdt:
                return {"ok": True, "amount": round(amount, 4), "token": "USDT (BEP20)"}

    tx = rpc_call("eth_getTransactionByHash", [tx_hash]).get("result") or {}
    if (tx.get("to") or "").lower() == WALLET.lower():
        bnb = int(tx.get("value", "0x0"), 16) / 1e18
        if bnb >= 0.0025:
            return {"ok": True, "amount": round(bnb, 6), "token": "BNB"}
    return {"ok": False}


def detect_prefix(text: str) -> str:
    up = text.upper()
    if "ALLPRO" in up:
        return "ALLPRO"
    if "SWPRO" in up or "SHORTSWAVE" in up:
        return "SWPRO"
    if "BFPRO" in up or "BEATFORGE" in up:
        return "BFPRO"
    if "PEPRO" in up or "POLYEDGE" in up:
        return "PEPRO"
    if "CIPRO" in up or "CRYPTOINVOICE" in up:
        return "CIPRO"
    if "BULKPRO" in up or "VIETBULK" in up:
        return "BULKPRO"
    if "QRPRO" in up or "STANDEE" in up:
        return "QRPRO"
    return "VBPRO"


def collect_fulfilled_tx_hashes() -> set[str]:
    """Replay-attack protection: gather all TxHashes already fulfilled in closed `order` issues."""
    res = subprocess.run(
        [
            "gh", "issue", "list",
            "--repo", REPO,
            "--label", "order",
            "--state", "closed",
            "--limit", "200",
            "--json", "body,comments",
        ],
        capture_output=True, text=True, encoding="utf-8", check=False,
    )
    if res.returncode != 0:
        return set()
    used: set[str] = set()
    for iss in json.loads(res.stdout or "[]"):
        for m in TX_RE.findall(iss.get("body") or ""):
            used.add(m.lower())
        for cm in iss.get("comments") or []:
            for m in TX_RE.findall(cm.get("body") or ""):
                used.add(m.lower())
    return used


def main() -> None:
    res = subprocess.run(
        [
            "gh", "issue", "list",
            "--repo", REPO,
            "--label", "order",
            "--state", "open",
            "--json", "number,title,body,author",
        ],
        capture_output=True, text=True, encoding="utf-8", check=False,
    )
    if res.returncode != 0:
        return
    issues = json.loads(res.stdout or "[]")
    if not issues:
        return

    used_txs = collect_fulfilled_tx_hashes()

    for iss in issues:
        num = iss["number"]
        blob = f"{iss.get('title', '')}\n{iss.get('body', '')}"
        m = TX_RE.search(blob)
        if not m:
            continue
        tx_hash = m.group(0)
        if tx_hash.lower() in used_txs:
            subprocess.run(
                [
                    "gh", "issue", "comment", str(num), "--repo", REPO,
                    "--body", f"Transaction `{tx_hash}` has already been redeemed for a previous order. Please provide a new transaction hash or email `vutantai95@gmail.com` if you need support.",
                ],
                check=False,
            )
            subprocess.run(["gh", "issue", "close", str(num), "--repo", REPO], check=False)
            continue

        prefix = detect_prefix(blob)
        min_usdt = 3.8 if prefix == "ALLPRO" else (2.8 if prefix in {"CIPRO", "PEPRO"} else 1.9)
        chk = verify_bsc_tx(tx_hash, min_usdt)
        if not chk.get("ok"):
            continue

        key = generate_key(prefix)
        used_txs.add(tx_hash.lower())
        author = (iss.get("author") or {}).get("login", "there")
        msg = (
            f"Thank you @{author} for supporting **PayDesk Studio**!\n\n"
            f"Your transaction `{tx_hash}` (+{chk['amount']} {chk['token']}) has been verified on BNB Smart Chain.\n\n"
            f"**Your Lifetime Pro License Key (ECDSA P-256 Signed):**\n```\n{key}\n```\n\n"
            f"Paste this key into the **Unlock / Upgrade PRO** dialog on any PayDesk Studio tool to activate permanently."
        )
        subprocess.run(["gh", "issue", "comment", str(num), "--repo", REPO, "--body", msg], check=False)
        subprocess.run(["gh", "issue", "close", str(num), "--repo", REPO], check=False)


if __name__ == "__main__":
    main()
