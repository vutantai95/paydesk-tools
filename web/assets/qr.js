/**
 * Offline Zero-Dependency QR Code Generator (ISO/IEC 18004, Byte Mode, ECC Level L, Versions 1-10).
 * Generates crisp SVG markup & boolean module matrices with zero external network calls.
 * Built by PayDesk Studio.
 */
(function (root) {
  "use strict";

  // ECC Level L capacity & RS block structure for Versions 1..10:
  // [totalCodewords, ecCodewordsPerBlock, group1Blocks, group1DataCW, group2Blocks, group2DataCW]
  const VERSION_SPECS = [
    null,
    [26, 7, 1, 19, 0, 0],     // V1  (21x21, max 17 bytes)
    [44, 10, 1, 34, 0, 0],    // V2  (25x25, max 32 bytes)
    [70, 15, 1, 55, 0, 0],    // V3  (29x29, max 53 bytes)
    [100, 20, 1, 80, 0, 0],   // V4  (33x33, max 78 bytes)
    [134, 26, 1, 108, 0, 0],  // V5  (37x37, max 106 bytes)
    [172, 18, 2, 68, 0, 0],   // V6  (41x41, max 134 bytes)
    [196, 20, 2, 78, 0, 0],   // V7  (45x45, max 154 bytes)
    [242, 24, 2, 97, 0, 0],   // V8  (49x49, max 192 bytes)
    [292, 30, 2, 116, 0, 0],  // V9  (53x53, max 230 bytes)
    [346, 18, 2, 68, 2, 69],  // V10 (57x57, max 271 bytes)
  ];

  const ALIGN_CENTERS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
  ];

  // GF(256) tables with primitive polynomial 0x11d
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1];
      rem[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
    return out;
  }

  function pickVersion(byteLen) {
    for (let v = 1; v < VERSION_SPECS.length; v++) {
      const s = VERSION_SPECS[v];
      const totalDataCW = s[2] * s[3] + s[4] * s[5];
      const countBits = v <= 9 ? 8 : 16;
      const maxDataBits = totalDataCW * 8;
      if (4 + countBits + byteLen * 8 <= maxDataBits) return v;
    }
    throw new Error("QR payload too long (max 271 bytes)");
  }

  function buildCodewords(bytes, version) {
    const [, ecPerBlock, g1Count, g1Data, g2Count, g2Data] = VERSION_SPECS[version];
    const totalDataCW = g1Count * g1Data + g2Count * g2Data;
    const bits = [];

    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    }

    // Mode 0100 (Byte)
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    // Terminator (up to 4 zeros)
    const maxBits = totalDataCW * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCW = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCW.push(b);
    }
    const pads = [0xec, 0x11];
    let p = 0;
    while (dataCW.length < totalDataCW) dataCW.push(pads[p++ & 1]);

    // Split into RS blocks
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Count; i++) {
      const blk = dataCW.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Count; i++) {
      const blk = dataCW.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecPerBlock));
    }

    // Interleave data then EC codewords
    const finalCW = [];
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) finalCW.push(blk[i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const ec of ecBlocks) finalCW.push(ec[i]);
    }
    return finalCW;
  }

  function bchFormatBits(ecBits, maskPattern) {
    const data = (ecBits << 3) | maskPattern;
    let rem = data << 10;
    const gen = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((rem >>> i) & 1) rem ^= gen << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function bchVersionBits(version) {
    let rem = version << 12;
    const gen = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((rem >>> i) & 1) rem ^= gen << (i - 12);
    }
    return (version << 12) | rem;
  }

  function createMatrix(text) {
    const bytes = utf8Bytes(String(text || ""));
    const version = pickVersion(bytes.length);
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, dark) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    }

    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          const dark = dist !== 2 && dist !== 4;
          setFunc(r, c, dark);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns (skip only the 3 corners overlapping finder patterns)
    const centers = ALIGN_CENTERS[version];
    const last = centers.length - 1;
    for (let ri = 0; ri < centers.length; ri++) {
      for (let ci = 0; ci < centers.length; ci++) {
        if ((ri === 0 && ci === 0) || (ri === 0 && ci === last) || (ri === last && ci === 0)) continue;
        const r = centers[ri];
        const c = centers[ci];
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(r + dr, c + dc, dist !== 1);
          }
        }
      }
    }

    // Reserve format info & dark module
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        setFunc(8, i, false);
        setFunc(i, 8, false);
      }
    }
    for (let i = size - 8; i < size; i++) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
    setFunc(size - 8, 8, true);

    // Version info for v >= 7
    if (version >= 7) {
      const vBits = bchVersionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = Boolean((vBits >>> i) & 1);
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Place data bits (zigzag upward/downward)
    const codewords = buildCodewords(bytes, version);
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = ((right + 1) & 2) === 0;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (!isFunc[r][c]) {
            let dark = false;
            if (bitIdx < totalBits) {
              dark = Boolean((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1);
              bitIdx++;
            }
            modules[r][c] = dark ? 1 : 0;
          }
        }
      }
    }

    // Mask pattern 0: (r + c) % 2 === 0 (clean & fast), plus format info for ECC-L (01)
    const mask = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && (r + c) % 2 === 0) {
          modules[r][c] ^= 1;
        }
      }
    }

    // Write format info bits (ECC Level L = 0b01)
    const fmt = bchFormatBits(0b01, mask);
    for (let i = 0; i <= 5; i++) modules[8][i] = (fmt >>> (14 - i)) & 1;
    modules[8][7] = (fmt >>> 8) & 1;
    modules[8][8] = (fmt >>> 7) & 1;
    modules[7][8] = (fmt >>> 6) & 1;
    for (let i = 9; i < 15; i++) modules[14 - i][8] = (fmt >>> (14 - i)) & 1;

    for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = (fmt >>> i) & 1;
    for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = (fmt >>> i) & 1;
    modules[size - 8][8] = 1;

    return { size, version, modules };
  }

  function toSvg(text, opts) {
    const o = opts || {};
    const quiet = o.quiet !== undefined ? o.quiet : 4;
    const fg = o.fg || "#0f172a";
    const bg = o.bg || "#ffffff";
    const { size, modules } = createMatrix(text);
    const total = size + quiet * 2;
    const rects = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) {
          rects.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR Code">` +
      `<rect width="${total}" height="${total}" fill="${bg}"/>` +
      `<path d="${rects.join("")}" fill="${fg}"/>` +
      `</svg>`
    );
  }

  const api = { createMatrix, toSvg };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.OfflineQR = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
