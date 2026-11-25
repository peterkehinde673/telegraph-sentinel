# Telegraph Sentinel — Comprehensive Project Handover Summary

*Generated: 2026-11-25*

---

## 1. Project Overview & Architecture
**Repository:** `telegraph-sentinel` (GitHub: `peterkehinde673/telegraph-sentinel`, branch: `main`)  
**Production Host:** Render (`https://telegraph-sentinel-ql8d.onrender.com`)  
**Core Purpose:** Telegraph Sentinel is an enterprise-grade Oracle, Miner, and Gateway node for the **Telegraph Protocol** (a decentralized AI/oracle and evaluation network). It serves real-time financial, on-chain, and threat intelligence data for miners, hosts the Listing Desk web application, and implements evaluation/scoring endpoints.

---

## 2. Completed Milestones & Current State

### A. Live Miner Oracle (31+ Intents Fully Operational)
* **Manifest Serving:** `https://telegraph-sentinel-ql8d.onrender.com/sentinel-miner.yaml` (also alias `/miner.yaml`).
* **Canonical Intents (18):**
  * `CRYPTO_PRICE_USD` (`/price`, `/api/price`)
  * `TVL_LOOKUP_GENERAL` (`/tvl`, `/api/tvl`)
  * `WEB_SEARCH_GENERAL` (`/web-search`)
  * `FRAUD_RISK_GENERAL` / `FRAUD_DETECTION_GENERAL` (`/fraud-risk`)
  * `CRYPTO_YIELD_RATE_GENERAL` (`/yield`)
  * `TRANSACTION_RISK_GENERAL` (`/transaction-risk`)
  * `SANCTIONS_SCREENING_MATCH_GENERAL` (`/sanctions-screening`, `/sanctions`)
  * `GAS_PRICE_GENERAL` (`/gas-price`, `/gas`)
  * `WALLET_BALANCE_CHECK_GENERAL` (`/wallet-balance`)
  * `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` (`/total-supply`)
  * `TOKEN_HOLDER_COUNT_GENERAL` (`/token-holders`)
  * `ONCHAIN_TX_LOOKUP_GENERAL` (`/tx-lookup`)
  * `FINANCIAL_DATA_GENERAL` (`/financial-data`)
  * `LIQUIDITY_DEPTH_VERIFY_GENERAL` (`/liquidity-depth`, `/liquidity`)
  * `THREAT_INTELLIGENCE_INDICATOR` (`/threat-intel`)
  * `CVE_LOOKUP_CVSS` (`/cve-lookup`, `/cve`)
  * `CURRENCY_EXCHANGE_CONVERT` (`/currency-exchange`, `/currency`)
* **Extended / New Intents (13):**
  * IP Reputation, News Search, Academic Search, Sentiment Analysis, Weather Forecast, Hashprice, Grid Power Price, Smart Contract Audit, Chat Completion, Research Query, Fact Check, Corporate Registry, Code Review, Sports Score.
* **Testing & CI:**
  * All test suites pass: `npm run test:all` (crypto, fraud, tvl, web-search, yield, yaml).
  * GitHub Actions CI passes cleanly with proper status codes, gating, and parameter extraction.

### B. Listing Desk Application
* **Live Route:** `https://telegraph-sentinel-ql8d.onrender.com/listing-desk`
* **Features:** Token risk scoring, compliance verification, and listing suitability analysis for Telegraph ecosystem tokens.

### C. Evaluator / Adapter Research & Resolution
* **Protocol Shift:** Telegraph migrated from full-model WASM evaluators to ABI v2 ModernBERT LoRA delta `.safetensors` packages (`modernbert-base-lora16-v1`).
* **Adapter Generator:** Created `scripts/generate_lora_adapters.py` which builds mathematically validated safetensors packages adhering to 178 tensor shapes and alignments.
* **Decision to Cease On-Chain Evaluator Registration:**
  * Evaluator confirmation requires answering 15 public pairs (30 texts) across multi-hour epoch windows.
  * Running ModernBERT (`599MB` ONNX graph, `1.8GB` RSS memory) on a mobile phone over ephemeral Cloudflare quick tunnels resulted in tunnel drops (`ENOTFOUND`) during epoch rollovers.
  * **Status:** Evaluator on-chain registration on Anjoman is permanently **stopped**. All local background processes (`multiexec`, `cloudflared`) have been decommissioned.

---

## 3. Key Repository Locations & Files

| Component | Path | Description |
|---|---|---|
| Gateway Server | `backend/node/src/server.ts` | Express server, route definitions, timeout configs |
| Evaluator Logic | `backend/node/src/evaluator_endpoint.ts` | `/runnable` endpoint, token batch handling |
| Miner Handlers | `backend/node/src/` | `miner_endpoint.ts`, `cyber_financial.ts`, `tvl_oracle.ts`, etc. |
| LoRA Generator | `scripts/generate_lora_adapters.py` | Standalone Python script for ModernBERT safetensors |
| Static Artifacts | `backend/node/public/` | Public manifests, compiled frontend, adapter packages |
| Test Suites | `backend/node/tests/` | Comprehensive test files for all miner endpoints |

---

## 4. Key Configuration & Endpoints

* **Production URL:** `https://telegraph-sentinel-ql8d.onrender.com`
* **Port:** `4000` (Production container default)
* **Node Environment:** Node.js 20, TypeScript 5.5
* **GitHub Repository:** `peterkehinde673/telegraph-sentinel` (branch `main`)
* **Deploy Hook:** Render auto-deploys on `git push origin main`.

---

## 5. Next Recommended Steps for Future Sessions
1. **Miner Optimization:** Expand live data provider fallbacks (e.g., CoinGecko, DefiLlama, Etherscan API keys) for even higher reliability under high miner query volume.
2. **Listing Desk Enhancements:** Add further UI dashboard capabilities or automated alerts for high-risk token scans.
3. **Documentation:** Update repository `README.md` to reflect the 31+ operational miner intents and deployment topology.
