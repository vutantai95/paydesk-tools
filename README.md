# PayDesk Studio — Offline Payment, E-Commerce & Web3 Utility Suite

A focused suite of fast, privacy-first browser tools running **100% locally** with zero external QR APIs, zero signups, and asymmetric **ECDSA P-256 (Web Crypto API)** offline Pro license verification.

## Core Commercial Suite

### Spearhead #1 — Vietnam VietQR, Shop & Freelancer Tools (Pro: 49,000 VND / $2 USDT)
| Tool | Path | Core Value |
| :--- | :--- | :--- |
| **VietBulk QR** | `web/tools/vietbulk/` | Paste from Excel/Google Sheets to batch-generate dynamic EMVCo VietQR payment slips + 1-click Zalo copy |
| **VietBill Pro** | `web/tools/vietbill/` | Vietnamese invoice & quote builder with dynamic VietQR for 14+ banks & A4 PDF export |
| **VietQR Standee Studio** | `web/tools/vietqr-standee/` | Printable A5/A4 tabletop payment QR standee with shop Wi-Fi credentials & 6 themes |
| **EcomProfit VN 2026** | `web/tools/ecom-profit/` | Shopee & TikTok Shop real net profit, platform fees, Affiliate, return rate & break-even ROAS calculator |
| **PixelSquish** | `web/tools/pixelsquish/` | Offline batch image compressor, WebP converter, Shopee 1000×1000 / TikTok 9:16 resizer & watermarker |
| **OPC Calc VN 2026** | `web/tools/opc-calc/` | One-Person Company (OPC) P&L & break-even calculator vs traditional staff/office overhead |
| **VietContract** | `web/tools/vietcontract/` | Vietnamese freelance service agreement builder with deposit/milestone breakdown & Word/PDF export |

### Spearhead #2 — Global Web3 & Prediction Market Tools (Pro: $3 USDT Auto-Fulfill on BSC)
| Tool | Path | Core Value |
| :--- | :--- | :--- |
| **PolyEdge Calc** | `web/tools/polyedge/` | Binary EV, Quarter-Kelly sizing, Dutch-book arbitrage & **Polymarket vs Kalshi** Cross-Venue Hedge calculator |
| **CryptoInvoice & PayLink** | `web/tools/crypto-invoice/` | 10-network USDT/USDC/BNB/ETH/SOL/BTC invoice & read-only `#pay=` PayLink generator with offline SVG QR |

### Services, Resources & PayDesk Labs
- **Productized Services (`web/services/`):** Custom automation scripts ($15), White-Label source packs ($20), custom micro-tools ($40).
- **Curated Stack (`web/resources/`):** Cost-optimized VPS, domain, e-commerce, and Web3 resource directory.
- **PayDesk Labs (`web/tools/deskdeck/`, `beatforge/`, `shortswave/`, `neon-pulse/`):** Experimental creator & desk utilities kept separate from the core commercial storefront.

## Offline Security & Core Architecture
- `web/assets/license.js`: Asymmetric **ECDSA P-256 (SHA-256)** verifier via Web Crypto API — embeds **only the Public Key JWK**; private signing key lives exclusively in isolated GitHub Actions Secrets (`PAYDESK_ECDSA_PRIV_HEX`).
- `scripts/fulfill_order.py`: Automated on-chain BSC (BEP20) payment verifier with closed-issue TxHash replay-attack protection.
- `web/assets/qr.js` & `web/assets/vietqr-emv-browser.js`: Zero-dependency ISO/IEC 18004 SVG QR encoder and EMVCo / Napas 247 CRC16-CCITT payload builder.

## License
MIT License — Copyright (c) 2026 PayDesk Studio.
