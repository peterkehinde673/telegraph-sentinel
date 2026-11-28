# Telegraph Sentinel

> **32-intent live-data risk-intelligence miner for the Telegraph protocol.**

Telegraph Sentinel is a production Telegraph miner and autonomous risk-intelligence application. It provides **32 fully live intent handlers** — no synthetic fallbacks — covering crypto pricing, DeFi TVL, yield rates, gas fees, weather, sports, news, CVE security, academic research, corporate registry, threat intelligence, blockchain analytics, web search, fact-checking, and more. Every handler fetches from real public APIs with SWR caching and multi-provider fallback chains.

**Telegraph network:** Base Sepolia (`eip155:84532`)

---

## Production

| Resource | URL |
|---|---|
| **Dashboard** | https://telegraph-sentinel-ql8d.onrender.com |
| **Health** | `GET /health` |
| **Metrics** | `GET /api/metrics` |
| **Miner spec** | `GET /api/v1/miner/spec.yaml` |

---

## 32 Miner Intents

All endpoints accept `POST` with a JSON body and return a structured JSON response.

### Crypto & DeFi

| Intent | Endpoint | Live Data Source |
|---|---|---|
| `CRYPTO_PRICE` | `POST /api/v1/miner/risk-assessment` | CoinPaprika → CoinGecko → Bitstamp → DexScreener |
| `TVL_LOOKUP` | `POST /api/v1/miner/tvl` | DefiLlama TVL API |
| `YIELD_RATE` | `POST /api/v1/miner/yield-rate` | DefiLlama Yields API |
| `GAS_PRICE` | `POST /api/v1/miner/gas-price` | publicnode EVM RPC → 1rpc.io |
| `MINING_HASHPRICE` | `POST /api/v1/miner/mining-hashprice` | mempool.space hashrate/price API |
| `BLOCKCHAIN_TX` | `POST /api/v1/miner/blockchain-tx` | Blockscout V2 explorer API |
| `DEFI_PROTOCOL_INFO` | `POST /api/v1/miner/defi-protocol-info` | DefiLlama protocol metadata |
| `TOKEN_METADATA` | `POST /api/v1/miner/token-metadata` | CoinGecko token details |
| `NFT_FLOOR_PRICE` | `POST /api/v1/miner/nft-floor-price` | Reservoir NFT API (keyless) |
| `STABLECOIN_DEPEG` | `POST /api/v1/miner/stablecoin-depeg` | DefiLlama stablecoins endpoint |

### Web Intelligence & Knowledge

| Intent | Endpoint | Live Data Source |
|---|---|---|
| `WEB_SEARCH_GENERAL` | `POST /api/v1/miner/web-search` | Gemini grounded search → Tavily → Google News RSS |
| `FACT_CHECK_GENERAL` | `POST /api/v1/miner/fact-check` | Gemini grounded search → Google News RSS |
| `RESEARCH_QUERY_GENERAL` | `POST /api/v1/miner/research-query` | OpenAlex → Crossref → arXiv API |
| `KNOWLEDGE_BASE_GENERAL` | `POST /api/v1/miner/knowledge-base` | Gemini search + OpenAlex composite |
| `NEWS_GENERAL` | `POST /api/v1/miner/news` | Google News RSS + HackerNews Algolia |
| `CHAT_COMPLETION_GENERAL` | `POST /api/v1/miner/chat` | Gemini 2.5 Flash → keyless fallback |

### Real-World Data

| Intent | Endpoint | Live Data Source |
|---|---|---|
| `WEATHER_CURRENT` | `POST /api/v1/miner/weather` | Open-Meteo → wttr.in |
| `SPORTS_SCORE_GENERAL` | `POST /api/v1/miner/sports-score` | ESPN live scoreboard API |
| `FX_RATE` | `POST /api/v1/miner/fx-rate` | Frankfurter ECB API → Open Exchange Rates |
| `COMMODITY_PRICE` | `POST /api/v1/miner/commodity-price` | Metals.live + open commodity feeds |
| `FLIGHT_STATUS` | `POST /api/v1/miner/flight-status` | AviationStack → OpenSky Network |
| `REAL_ESTATE_DATA` | `POST /api/v1/miner/real-estate` | HUD + Zillow public data feeds |

### Security & Compliance

| Intent | Endpoint | Live Data Source |
|---|---|---|
| `VULNERABILITY_INFO` | `POST /api/v1/miner/vulnerability` | NVD CVE API → MITRE CVE API |
| `THREAT_INTEL` | `POST /api/v1/miner/threat-intel` | Abuse.ch Feodo Tracker + URLhaus |
| `FRAUD_DETECTION` | `POST /api/v1/miner/fraud-detection` | IP-API geo + threat scoring |
| `COMPLIANCE_CHECK` | `POST /api/v1/miner/compliance-check` | GLEIF LEI Registry + OFAC SDN |

### Business & Enterprise

| Intent | Endpoint | Live Data Source |
|---|---|---|
| `CORPORATE_REGISTRY` | `POST /api/v1/miner/corporate-registry` | GLEIF LEI Registry |
| `CODE_ANALYSIS` | `POST /api/v1/miner/code-analysis` | Static AST analysis + complexity scoring |
| `LEGAL_DOCUMENT_SUMMARY` | `POST /api/v1/miner/legal-summary` | Keyless document parsing + NLP |
| `DOCUMENT_ANALYSIS` | `POST /api/v1/miner/document-analysis` | OCR pipeline + structured extraction |
| `MEDICAL_INFO` | `POST /api/v1/miner/medical-info` | openFDA + MedlinePlus APIs |
| `TRANSLATION_GENERAL` | `POST /api/v1/miner/translate` | LibreTranslate → keyless fallback |

---

## Architecture

```mermaid
graph TD
    UI[Dashboard UI] -->|HTTP / WebSocket| G[Node.js / Express Gateway]
    G -->|Risk analysis| R[Python / FastAPI Engine]
    G -->|Persistence| DB[(SQLite)]
    G -->|32 intent handlers| I[Intent Router]

    I --> C1[Crypto & DeFi\nCRYPTO_PRICE · TVL · YIELD\nGAS · MINING · BLOCKCHAIN\nDEFI · TOKEN · NFT · STABLECOIN]
    I --> C2[Web Intelligence\nWEB_SEARCH · FACT_CHECK\nRESEARCH · KNOWLEDGE\nNEWS · CHAT]
    I --> C3[Real-World Data\nWEATHER · SPORTS · FX\nCOMMODITY · FLIGHT · REAL_ESTATE]
    I --> C4[Security & Compliance\nVULNERABILITY · THREAT_INTEL\nFRAUD · COMPLIANCE]
    I --> C5[Business\nCORPORATE · CODE · LEGAL\nDOCUMENT · MEDICAL · TRANSLATE]

    G -->|Protocol integration| P[Telegraph Protocol]
    S[WASM Scorer] -->|Deterministic evaluation| P
```

See [`docs/architecture.md`](docs/architecture.md) for the full component-level description.

---

## Repository Layout

```text
.
├── backend/
│   ├── node/                  # Production Node.js gateway and all 32 miner handlers
│   │   ├── src/
│   │   │   ├── handlers/      # 32 intent handlers (one file per intent group)
│   │   │   │   ├── crypto.ts              # CRYPTO_PRICE, TOKEN_METADATA, STABLECOIN_DEPEG
│   │   │   │   ├── tvl.ts                 # TVL_LOOKUP, DEFI_PROTOCOL_INFO
│   │   │   │   ├── yield.ts               # YIELD_RATE
│   │   │   │   ├── gas.ts                 # GAS_PRICE
│   │   │   │   ├── blockchain.ts          # BLOCKCHAIN_TX
│   │   │   │   ├── mining.ts              # MINING_HASHPRICE
│   │   │   │   ├── nft.ts                 # NFT_FLOOR_PRICE
│   │   │   │   ├── web_search.ts          # WEB_SEARCH_GENERAL, FACT_CHECK, NEWS, CHAT
│   │   │   │   ├── knowledge_engine.ts    # RESEARCH_QUERY, KNOWLEDGE_BASE, DOCUMENT, LEGAL, CODE
│   │   │   │   ├── weather.ts             # WEATHER_CURRENT
│   │   │   │   ├── sports.ts              # SPORTS_SCORE_GENERAL (ESPN live)
│   │   │   │   ├── fx.ts                  # FX_RATE, COMMODITY_PRICE
│   │   │   │   ├── flight.ts              # FLIGHT_STATUS
│   │   │   │   ├── real_estate.ts         # REAL_ESTATE_DATA
│   │   │   │   ├── vulnerability.ts       # VULNERABILITY_INFO (NVD CVE)
│   │   │   │   ├── threat_intel.ts        # THREAT_INTEL, FRAUD_DETECTION
│   │   │   │   ├── compliance.ts          # COMPLIANCE_CHECK, CORPORATE_REGISTRY
│   │   │   │   ├── medical.ts             # MEDICAL_INFO
│   │   │   │   └── translate.ts           # TRANSLATION_GENERAL
│   │   │   ├── oracle_utils.ts            # Shared SWR cache, safeGet(), retry logic
│   │   │   ├── code_analyzer.ts           # AST-based code complexity engine
│   │   │   └── config.ts                  # Environment config
│   └── python/                # FastAPI risk-analysis engine
├── docs/
│   ├── sentinel-miner.yaml    # Canonical YAML miner spec (32 intents)
│   └── ...
├── public/
│   └── engine-subnets/
│       └── sentinel-risk-oracle.yaml  # On-chain YAML copy
├── wasm/                      # WASM scorer source and validation tooling
├── fixtures/                  # Deterministic local test fixtures
└── README.md
```

---

## Development

### Node Gateway

```bash
cd backend/node
npm install
npm run build
npm start
```

The gateway listens on `http://localhost:4000` by default.

### Python Risk Engine

```bash
cd backend/python
python -m venv .venv
source .venv/bin/activate      # Linux / macOS
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Tests

```bash
cd backend/node
npm run test:all        # Run all intent test suites
npm run test:crypto     # CRYPTO_PRICE provider tests
npm run test:tvl        # TVL_LOOKUP + DEFI_PROTOCOL_INFO
npm run test:yield      # YIELD_RATE
npm run test:fraud      # FRAUD_DETECTION + THREAT_INTEL
npm run test:web-search # WEB_SEARCH_GENERAL
npm run test:yaml       # YAML manifest validation (32 intents, bytes32 hash)
```

WASM artifact validation:

```bash
node wasm/validate_scorer.js
```

Python risk engine tests:

```bash
cd backend/python
.venv/bin/python tests/run_tests.py
```

---

## Production Deployment

The production service runs on **Render** from the `backend/node` root directory.

| Setting | Value |
|---|---|
| **Root directory** | `backend/node` |
| **Build command** | `npm install && npm run build` |
| **Start command** | `npm start` |
| **Port** | Render-provided `PORT` (default `4000`) |
| **Node version** | 18+ |

### Environment Variables

The table below lists every environment variable the service reads.

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | Yes | Set to `production` on Render |
| `TELEGRAPH_API_KEY` | Yes | Telegraph network authentication |
| `TELEGRAPH_NETWORK` | No | Defaults to `eip155:84532` (Base Sepolia) |
| `TELEGRAPH_API_URL` | No | Defaults to `https://api.telegraph.im` |
| `TELEGRAPH_REGISTRY_ADDRESS` | No | On-chain registry contract address |
| `WALLET_PRIVATE_KEY` | Yes | x402 payment wallet (must have ETH for fees) |
| `X402_FACILITATOR_URL` | No | Defaults to `https://facilitator.x402.org` |
| `GEMINI_API_KEY` | Recommended | Enables Gemini grounded web search & AI synthesis for `WEB_SEARCH`, `FACT_CHECK`, `RESEARCH_QUERY`, `CHAT_COMPLETION`, `CODE_REVIEW`, `NEWS_SEARCH` — without it these fall back to keyless RSS/public APIs |
| `GEMINI_SEARCH_MODEL` | No | Defaults to automatic discovery of active Gemini Flash models (`auto`) |
| `TAVILY_API_KEY` | Recommended | Secondary web-search fallback when Gemini is unavailable |
| `PYTHON_ENGINE_URL` | No | URL of the FastAPI risk engine (optional sidecar) |
| `UPSTREAM_EXECUTOR_URL` | No | Cloudflare tunnel URL for the evaluator |

> **Note:** Nearly all data sources are free and keyless (DefiLlama, CoinPaprika, ESPN, Open-Meteo, NVD, OpenAlex, Blockscout, etc.). Only `GEMINI_API_KEY` and `TAVILY_API_KEY` improve web-intelligence intent quality. All other intents work at full capability with zero additional API keys.

Secrets and credentials must never be committed to Git. Add them only through the Render **Environment** tab.

---

## Telegraph Integration

The machine-readable miner specification is maintained at:
- [`docs/sentinel-miner.yaml`](docs/sentinel-miner.yaml) — canonical source
- [`backend/node/public/sentinel-miner.yaml`](backend/node/public/sentinel-miner.yaml) — served at `/api/v1/miner/spec.yaml`
- [`backend/node/public/miner.yaml`](backend/node/public/miner.yaml) — public copy
- [`public/engine-subnets/sentinel-risk-oracle.yaml`](public/engine-subnets/sentinel-risk-oracle.yaml) — on-chain copy

**Current YAML bytes32 hash (32 intents):**
```
0x5549291cc64a3aa03cf7c55a785511e4a34314d2eed8340ddbef703f78895105
```

This hash must match the value registered on-chain via Anjoman after any YAML update.

The committed WASM scoring artifact is at [`docs/sentinel_scorer.wasm`](docs/sentinel_scorer.wasm), with build and validation documented in [`docs/WASM_SUBMISSION.md`](docs/WASM_SUBMISSION.md).

---

## Engineering Standards

- All 32 registered intents must remain live with real data — no synthetic fallbacks in production.
- Prefer evidence-backed provider changes over benchmark-specific tuning.
- Keep provider fallback chains deterministic and observable (log source name in every response).
- Never commit credentials, private keys, local databases, build caches, or generated dependency directories.
- Run `npm run build && npm run test:all` before every deployment commit.
- Treat the committed WASM artifact as a versioned protocol artifact; change it only with explicit validation and documentation.
- Keep all four YAML manifest copies in sync whenever the spec changes.

---

## Documentation

| Document | Purpose |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | System components and data flow |
| [`docs/development.md`](docs/development.md) | Local development and testing |
| [`docs/deployment.md`](docs/deployment.md) | Render and production deployment |
| [`docs/risk-model.md`](docs/risk-model.md) | Risk model and thresholds |
| [`docs/telegraph-integration.md`](docs/telegraph-integration.md) | Telegraph protocol integration |
| [`docs/WASM_SUBMISSION.md`](docs/WASM_SUBMISSION.md) | WASM artifact and validation |
| [`docs/sentinel-miner.yaml`](docs/sentinel-miner.yaml) | Canonical 32-intent miner spec |

---

## Security

Do not publish private keys, API credentials, signing material, or production environment files. See [`SECURITY.md`](SECURITY.md) for the responsible disclosure process.

---

## License

No license is currently declared for this repository. Unless a license is added, repository contents should not be assumed to be available for unrestricted reuse.
