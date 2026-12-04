# PayDesk Studio — Free Client-Side Payment, VietQR, E-Commerce & Web3 Invoicing Tools

A suite of fast, privacy-first web utilities that run **100% locally in your browser** with built-in **offline SVG QR code generation** (zero external QR API calls, no signup required).

## Included Tools

| Tool | Best For | Highlights |
| :--- | :--- | :--- |
| **VietBulk QR** (`web/tools/vietbulk/`) | Landlords, Tutors, Clubs (VN) | Paste directly from Excel/Google Sheets to batch-generate dynamic VietQR payment slips + 1-click Zalo message copy |
| **CryptoInvoice & PayLink** (`web/tools/crypto-invoice/`) | Global Freelancers & Web3 Contractors | Printable PDF invoices + read-only `#pay=` PayLinks for 10 networks (USDT, USDC, BNB, ETH, SOL, BTC) |
| **PolyEdge Calc** (`web/tools/polyedge/`) | Prediction Market & Polymarket Traders | Expected Value (EV), Quarter-Kelly sizing, annualized yield, multi-outcome Dutch-book arbitrage & Trade Journal |
| **VietBill Pro** (`web/tools/vietbill/`) | Freelancers & Online Shops (VN) | Professional Vietnamese invoice & quote builder with dynamic EMVCo VietQR for 14+ banks |
| **VietQR Standee Studio** (`web/tools/vietqr-standee/`) | Cafés, Retail Counters & Spas (VN) | Printable A5/A4 tabletop payment QR standee designer with shop Wi-Fi credentials & 6 themes |
| **EcomProfit VN 2026** (`web/tools/ecom-profit/`) | Shopee & TikTok Shop Sellers (VN) | Real net profit, platform fee, Affiliate, return rate, tax & break-even ROAS calculator with shareable links |
| **VietContract** (`web/tools/vietcontract/`) | Vietnamese Freelancers & Studios | Vietnamese service contract generator with automatic deposit/milestone breakdown & Word/PDF export |
| **NEON PULSE** (`web/tools/neon-pulse/`) | Casual Arcade & Mobile Players | 60 FPS one-tap orbital reflex game with Daily Challenge seeds, Web Audio synth & friend challenge links |
| **BeatForge Studio** (`web/tools/beatforge/`) | Video Creators & Indie Game Devs | Procedural Lo-fi, Synthwave, Cyberpunk & Arcade beat sequencer with offline 16-bit Stereo `.WAV` export |
| **ShortsWave Studio** (`web/tools/shortswave/`) | TikTok, Shorts & Podcast Creators | Turn `.WAV`/`.MP3` beats or clips into 9:16/1:1/16:9 waveform visualizer `.WEBM` videos with timed hook captions offline |
| **OPC Calc VN 2026** (`web/tools/opc-calc/`) | Solo Founders & One-Person Companies (VN) | Compare One-Person Company (OPC) lean automation P&L & break-even vs traditional staff/office overhead |
| **DeskDeck** (`web/tools/deskdeck/`) | Traders, Creators & Second-Screen Users | Fullscreen dark browser desk panel with live clock, Pomodoro focus timer, live BTC/ETH/BNB/SOL/Gold ticker, scratchpad & offline QR pad |
| **Custom Services & White-Label** (`web/services/`) | Shops, Businesses & Agencies | Productized automation scripts ($15), White-Label source packs ($20), and custom web micro-tools ($40) |
| **Curated Stack & Resources** (`web/resources/`) | Shop Owners, Freelancers & Devs | Cost-optimized infrastructure directory (VPS, domains, VietQR, Web3 & Ecom tools) |

## Offline Core Architecture
- `web/assets/qr.js`: Pure JavaScript ISO/IEC 18004 QR Code SVG encoder (Versions 1–10, Byte Mode, GF(256) Reed-Solomon).
- `web/assets/vietqr-emv-browser.js`: Zero-dependency EMVCo / Napas 247 VietQR payload builder & CRC16-CCITT verifier.

## Pro License & Support
Core features are free forever. One-time Pro licenses (49,000 VND / $2–$3 USDT lifetime) unlock unlimited batch generation, custom brand logos, unbranded PDFs, and CSV accounting exports.
- Support Email: `vutantai95@gmail.com`
- Crypto Orders (USDT/BNB BEP20): Automated on-chain verification via GitHub Issues (`order` label).

## License
MIT License — Copyright (c) 2026 PayDesk Studio.
