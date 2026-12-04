/**
 * PayDesk Studio — Asymmetric ECDSA P-256 Offline Pro License Verifier (Web Crypto API).
 *
 * Security model:
 * - Only the NIST P-256 PUBLIC KEY (JWK) is embedded here.
 * - The private signing key NEVER leaves the isolated order-fulfillment backend.
 * - Valid tokens follow `PD2.<PREFIX>.<ID8>.<ECDSA_P1363_SIG_B64URL>`.
 * - Opening DevTools (F12) reveals only the public key; keys cannot be forged client-side.
 */
(function (root) {
  "use strict";

  const STORAGE_KEY = "paydesk_pro_key_v2";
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

  const PUBLIC_JWK = Object.freeze({
    kty: "EC",
    crv: "P-256",
    x: "m9vbQnNSFnATQaIR4l4AqcIG_NMyxd-6xIOEs0GVMD4",
    y: "q7lEHVi7QY8MhuGh6k0syAjbRmBWllf5r_ttjgs9HnY",
    ext: true,
  });

  let cachedKeyPromise = null;
  let verifiedState = false;
  const listeners = [];

  function b64UrlToBytes(b64url) {
    const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    if (typeof Buffer !== "undefined") {
      return new Uint8Array(Buffer.from(b64 + pad, "base64"));
    }
    const bin = atob(b64 + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function getSubtle() {
    if (root.crypto && root.crypto.subtle) return root.crypto.subtle;
    return null;
  }

  function getPublicKey(jwkOverride) {
    const subtle = getSubtle();
    if (!subtle) return Promise.reject(new Error("Web Crypto API unavailable"));
    if (jwkOverride) {
      return subtle.importKey(
        "jwk",
        jwkOverride,
        { name: "ECDSA", namedCurve: "P-256" },
        false,
        ["verify"]
      );
    }
    if (!cachedKeyPromise) {
      cachedKeyPromise = subtle.importKey(
        "jwk",
        PUBLIC_JWK,
        { name: "ECDSA", namedCurve: "P-256" },
        false,
        ["verify"]
      );
    }
    return cachedKeyPromise;
  }

  async function verifyKey(raw, jwkOverride) {
    const parts = String(raw || "").trim().split(".");
    if (parts.length !== 4) return false;
    const [ver, prefix, tokenId, sigB64] = parts;
    if (ver !== "PD2") return false;
    if (!VALID_PREFIXES.includes(prefix)) return false;
    if (!/^[A-Z2-9]{8}$/.test(tokenId)) return false;
    try {
      const sigBytes = b64UrlToBytes(sigB64);
      if (sigBytes.length !== 64) return false;
      const msgBytes = new TextEncoder().encode(ver + "." + prefix + "." + tokenId);
      const subtle = getSubtle();
      if (!subtle) return false;
      const pubKey = await getPublicKey(jwkOverride);
      return await subtle.verify(
        { name: "ECDSA", hash: "SHA-256" },
        pubKey,
        sigBytes,
        msgBytes
      );
    } catch (e) {
      return false;
    }
  }

  function getStoredKey() {
    try {
      return localStorage.getItem(STORAGE_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function isPro() {
    return verifiedState;
  }

  function notify() {
    listeners.forEach((fn) => {
      try {
        fn(verifiedState);
      } catch (e) {}
    });
  }

  async function activateKey(raw) {
    const trimmed = String(raw || "").trim();
    const ok = await verifyKey(trimmed);
    if (!ok) return false;
    verifiedState = true;
    try {
      localStorage.setItem(STORAGE_KEY, trimmed);
    } catch (e) {}
    notify();
    return true;
  }

  const ready = (async function bootstrap() {
    const stored = getStoredKey();
    if (!stored) {
      verifiedState = false;
      return false;
    }
    verifiedState = await verifyKey(stored);
    if (!verifiedState) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
    }
    notify();
    return verifiedState;
  })();

  function onReady(cb) {
    if (typeof cb === "function") {
      listeners.push(cb);
      ready.then((ok) => cb(ok));
    }
    return ready;
  }

  const api = {
    SCHEME: "ECDSA-P256-SHA256",
    PUBLIC_JWK,
    VALID_PREFIXES,
    verifyKey,
    getStoredKey,
    isPro,
    activateKey,
    ready,
    onReady,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.PayDeskLicense = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
