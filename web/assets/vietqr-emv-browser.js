/**
 * Browser-global EMVCo / Napas 247 VietQR payload builder (zero external dependencies).
 * Pairs with OfflineQR (web/assets/qr.js) to render instant 0ms offline VietQR SVGs.
 */
(function (root) {
  "use strict";

  const NAPAS_AID = "A000000727";
  const BANK_BINS = {
    TCB: "970407", VCB: "970436", MB: "970422", BIDV: "970418", ICB: "970415",
    VBA: "970405", ACB: "970416", VPB: "970432", TPB: "970423", STB: "970403",
    HDB: "970437", VIB: "970441", SHB: "970443", EIB: "970431", MSB: "970426",
    OCB: "970448", LPB: "970449", SEAB: "970440", NAB: "970428", ABB: "970425",
    BAB: "970409", SCB: "970429", PBVN: "970439", CAKE: "546034", UBANK: "546035",
    TIMO: "963388"
  };

  function tlv(tag, val) {
    return tag + String(val.length).padStart(2, "0") + val;
  }

  function sanitizeAscii(text, maxLen) {
    const s = String(text || "").replace(/đ/g, "d").replace(/Đ/g, "D");
    const norm = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    return norm.replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim().slice(0, maxLen || 50);
  }

  function crc16Ccitt(str) {
    const bytes = new TextEncoder().encode(str);
    let crc = 0xffff;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i] << 8;
      for (let b = 0; b < 8; b++) {
        crc = (crc & 0x8000) ? (((crc << 1) ^ 0x1021) & 0xffff) : ((crc << 1) & 0xffff);
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }

  function buildPayload(bankId, accountNo, amount, memo) {
    const code = String(bankId || "").trim().toUpperCase();
    const bin = /^\d{6}$/.test(code) ? code : (BANK_BINS[code] || "970407");
    const acc = String(accountNo || "").replace(/\s+/g, "");
    if (!acc) return "";
    const beneficiary = tlv("00", bin) + tlv("01", acc);
    const merchantInfo = tlv("00", NAPAS_AID) + tlv("01", beneficiary) + tlv("02", "QRIBFTTA");
    const numAmt = Number(amount || 0);
    const isDynamic = numAmt > 0;
    const parts = [
      tlv("00", "01"),
      tlv("01", isDynamic ? "12" : "11"),
      tlv("38", merchantInfo),
      tlv("53", "704")
    ];
    if (isDynamic) parts.push(tlv("54", String(Math.round(numAmt))));
    parts.push(tlv("58", "VN"));
    const cleanMemo = sanitizeAscii(memo, 50);
    if (cleanMemo) parts.push(tlv("62", tlv("08", cleanMemo)));
    const body = parts.join("") + "6304";
    return body + crc16Ccitt(body);
  }

  function toSvgDataUri(bankId, accountNo, amount, memo) {
    const payload = buildPayload(bankId, accountNo, amount, memo);
    if (!payload || !root.OfflineQR) return "";
    const svg = root.OfflineQR.toSvg(payload, { quiet: 3 });
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  root.VietQrOffline = { BANK_BINS, buildPayload, toSvgDataUri };
})(typeof globalThis !== "undefined" ? globalThis : window);
