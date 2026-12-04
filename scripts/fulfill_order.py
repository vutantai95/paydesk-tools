"""Automated on-chain BSC (BEP20) payment verifier & License Key issuer for PayDesk Studio.

Includes strict TxHash replay-attack protection by scanning closed `order` issues before
issuing any new Pro License Key.
"""
from __future__ import annotations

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
SALT = "PAYDESK2026SALT"
TX_RE = re.compile(r"0x[a-fA-F0-9]{64}")


def compute_check(body: str) -> str:
    h1 = 2166136261
    h2 = 0x9E3779B9
    for i, ch in enumerate(body + SALT):
        code = ord(ch)
        h1 ^= code
        h1 = (h1 * 16777619) & 0xFFFFFFFF
        h2 = ((h2 << 5) ^ (h2 >> 3) ^ (code * (i + 17))) & 0xFFFFFFFF
    mixed = (h1 ^ h2) & 0xFFFFFFFF
    out = []
    for _ in range(4):
        out.append(ALPHABET[mixed % len(ALPHABET)])
        mixed //= len(ALPHABET)
        mixed ^= 0x5A3C
    return "".join(out)


def generate_key(prefix: str) -> str:
    p1 = "".join(secrets.choice(ALPHABET) for _ in range(4))
    p2 = "".join(secrets.choice(ALPHABET) for _ in range(4))
    body = f"{prefix}-{p1}-{p2}"
    return f"{body}-{compute_check(body)}"


def rpc_call(method: str, params: list) -> dict:
    payload = json.dumps({"jsonrpc": "2.0", "method": method, "params": params, "id": 1}).encode()
    for url in BSC_RPCS:
        try:
            req = urllib.request.Request(
                url,
                data=payload,
                headers={"Content-Type": "application/json", "User-Agent": "PayDeskVerifier/1.1"},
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
            f"**Your Lifetime Pro License Key:** `{key}`\n\n"
            f"Paste this key into the **Unlock / Upgrade PRO** dialog on any PayDesk Studio tool to activate permanently."
        )
        subprocess.run(["gh", "issue", "comment", str(num), "--repo", REPO, "--body", msg], check=False)
        subprocess.run(["gh", "issue", "close", str(num), "--repo", REPO], check=False)


if __name__ == "__main__":
    main()
