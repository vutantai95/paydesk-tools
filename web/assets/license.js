/**
 * PayDesk Studio — Unified Offline Pro License Verifier (Single Source of Truth).
 * Deterministic FNV-1a + Golden Ratio checksum matching backend license issuers.
 * Any valid Pro key unlocks PRO features across the entire PayDesk Studio suite.
 */
(function (root) {
  "use strict";

  const STORAGE_KEY = "paydesk_pro_key";
  const LEGACY_STORAGE_KEY = "vietbill_pro_key";
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const SALT = "PAYDESK2026SALT";
  const VALID_PREFIXES = Object.freeze([
    "VBPRO",
    "QRPRO",
    "BULKPRO",
    "CIPRO",
    "PEPRO",
    "BFPRO",
    "SWPRO",
    "ALLPRO",
  ]);

  function computeCheck(body) {
    let h1 = 2166136261 >>> 0;
    let h2 = 0x9e3779b9 >>> 0;
    const str = body + SALT;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      h1 = (h1 ^ code) >>> 0;
      h1 = Math.imul(h1, 16777619) >>> 0;
      h2 = (((h2 << 5) ^ (h2 >>> 3) ^ Math.imul(code, i + 17)) >>> 0);
    }
    let mixed = (h1 ^ h2) >>> 0;
    let out = "";
    for (let i = 0; i < 4; i++) {
      out += ALPHABET[mixed % ALPHABET.length];
      mixed = (Math.floor(mixed / ALPHABET.length) ^ 0x5a3c) >>> 0;
    }
    return out;
  }

  function verifyKey(raw) {
    const parts = String(raw || "").trim().toUpperCase().split("-");
    if (parts.length !== 4) return false;
    const [prefix, p1, p2, chk] = parts;
    if (!VALID_PREFIXES.includes(prefix)) return false;
    if (p1.length !== 4 || p2.length !== 4 || chk.length !== 4) return false;
    return computeCheck(prefix + "-" + p1 + "-" + p2) === chk;
  }

  function getStoredKey() {
    try {
      return (
        localStorage.getItem(STORAGE_KEY) ||
        localStorage.getItem(LEGACY_STORAGE_KEY) ||
        ""
      );
    } catch (e) {
      return "";
    }
  }

  function isPro() {
    return verifyKey(getStoredKey());
  }

  function activateKey(raw) {
    const normalized = String(raw || "").trim().toUpperCase();
    if (!verifyKey(normalized)) return false;
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
      localStorage.setItem(LEGACY_STORAGE_KEY, normalized);
    } catch (e) {}
    return true;
  }

  const api = {
    VALID_PREFIXES,
    computeCheck,
    verifyKey,
    getStoredKey,
    isPro,
    activateKey,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.PayDeskLicense = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
