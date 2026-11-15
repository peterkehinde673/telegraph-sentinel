# Telegraph Sentinel: Autonomous Token Listing Desk & Pre-Flight Diligence Copilot
**Track 3 Submission: Commercial Applications & Autonomous Agents**
**Anjoman Hackathon • Subnet Miner Node #501**

- **Live Application URL**: [https://telegraph-sentinel-ql8d.onrender.com/listing-desk](https://telegraph-sentinel-ql8d.onrender.com/listing-desk)
- **Track 1 Miner Gateway**: [https://telegraph-sentinel-ql8d.onrender.com](https://telegraph-sentinel-ql8d.onrender.com)
- **Verified Miner YAML**: [https://telegraph-sentinel-ql8d.onrender.com/sentinel-miner.yaml](https://telegraph-sentinel-ql8d.onrender.com/sentinel-miner.yaml)
- **Repository**: [https://github.com/v1101-hash/telegraph-sentinel](https://github.com/v1101-hash/telegraph-sentinel)

---

## 1. Executive Summary

Centralized Exchanges (CEXs) and decentralized launchpads/aggregators receive dozens of token listing applications weekly. Conducting thorough diligence requires cross-referencing multiple disparate domains:
1. **Smart Contract Code Security** (vulnerabilities, reentrancy, unconstrained mint backdoors, honeypot signatures)
2. **Market & Liquidity Viability** (2% order book depth, AMM pool reserves, 24h volatility, price stability)
3. **Tokenomics & Decentralization** (total supply, vesting cliffs, whale holder concentration)
4. **Sanctions & Compliance** (OFAC SDN lists, sanctioned mixers, phishing & drainer kit databases)
5. **Market Sentiment & Media Intelligence** (community reputation, regulatory lawsuits, exploit news)

Traditionally, this takes **25 to 40 analyst hours per token** across 6+ different platforms (Etherscan, DexScreener, Chainalysis, CertiK, X/Twitter), costing exchanges over $15,000 per review while still leaving blind spots that lead to exploit liabilities.

**The Sentinel Listing Desk** is the first **Autonomous Pre-Flight Diligence Copilot** built natively on top of the **Telegraph Subnet Protocol**. In under **3 seconds**, it federates **15 distinct Telegraph Miner Intents**, analyzes the token across 5 institutional risk pillars, computes a composite risk score (0–100) and letter grade (`AAA` to `D`), enforces hard regulatory/security gating (e.g. instant rejection for OFAC matches or drainers), and exports a cryptographic Markdown/JSON Diligence Dossier for executive sign-off.

---

## 2. Commercial Mission Alignment

The application directly satisfies two of the 15 commercial missions specified for the Telegraph Hackathon:

| Mission | Category | Alignment in Sentinel Listing Desk |
| :--- | :--- | :--- |
| **Mission 01** | **Exchange: Global spot & derivatives venues** | Automates the listing diligence pipeline for spot, margin, and perpetual venues; determines initial leverage caps, minimum market maker depth SLAs, and phased deposit confirmation schedules. |
| **Mission 14** | **Web3 Native & DeFi Security** | Pre-flight security audits, static bytecode analysis, known CVE checks, phishing/drainer heuristic detection, and OFAC sanctions gating. |

---

## 3. Five Diligence Risk Pillars & Federated Telegraph Intents

The agent orchestrates 15 Telegraph Miner Intents concurrently:

```mermaid
flowchart TD
    User["🏛️ Exchange Listing Team / Autonomous Bot"] --> Desk["⚡ Sentinel Listing Desk Agent"]
    
    Desk --> P1["1. Code & Contract Security (25%)"]
    Desk --> P2["2. Market & Liquidity Viability (25%)"]
    Desk --> P3["3. Tokenomics & Distribution (20%)"]
    Desk --> P4["4. Sanctions & AML Compliance (15%)"]
    Desk --> P5["5. Sentiment & Fundamentals (15%)"]

    P1 --> I1["SMART_CONTRACT_AUDIT_GENERAL"]
    P1 --> I2["CODE_REVIEW_GENERAL"]
    P1 --> I3["CVE_LOOKUP_CVSS"]

    P2 --> I4["CRYPTO_PRICE_USD"]
    P2 --> I5["LIQUIDITY_DEPTH_VERIFY_GENERAL"]
    P2 --> I6["TVL_LOOKUP_GENERAL"]
    P2 --> I7["FINANCIAL_DATA_GENERAL"]

    P3 --> I8["TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL"]
    P3 --> I9["TOKEN_HOLDER_COUNT_GENERAL"]

    P4 --> I10["SANCTIONS_SCREENING_MATCH_GENERAL"]
    P4 --> I11["FRAUD_RISK_GENERAL"]
    P4 --> I12["THREAT_INTELLIGENCE_INDICATOR"]

    P5 --> I13["SENTIMENT_ANALYSIS_GENERAL"]
    P5 --> I14["NEWS_SEARCH_GENERAL"]
    P5 --> I15["RESEARCH_QUERY_GENERAL"]

    P1 & P2 & P3 & P4 & P5 --> Scorer["Autonomous Scoring & Gating Engine"]
    Scorer --> Output["Institutional Diligence Dossier + Telegraph Cryptographic Root Hash"]
```

### Pillar Breakdown

1. **Smart Contract & Technical Security (25% Weight)**:
   - Queries `SMART_CONTRACT_AUDIT_GENERAL`, `CODE_REVIEW_GENERAL`, and `CVE_LOOKUP_CVSS`.
   - Validates verified source code, checks for reentrancy, unconstrained owner minting, proxy upgrade hazards, and known library vulnerabilities.
2. **Market Liquidity & Execution Viability (25% Weight)**:
   - Queries `CRYPTO_PRICE_USD`, `LIQUIDITY_DEPTH_VERIFY_GENERAL`, `TVL_LOOKUP_GENERAL`, and `FINANCIAL_DATA_GENERAL`.
   - Evaluates 2% order book depth ($1M+ threshold), 24-hour VWAP volatility, turnover velocity, and liquidity pool depth.
3. **Tokenomics & Holder Distribution (20% Weight)**:
   - Queries `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` and `TOKEN_HOLDER_COUNT_GENERAL`.
   - Assesses unique holder counts (> 2,500 healthy threshold), whale concentration (top 10 non-contract wallets owning > 50% triggers high dump risk penalty).
4. **Sanctions, AML & Compliance (15% Weight)**:
   - Queries `SANCTIONS_SCREENING_MATCH_GENERAL`, `FRAUD_RISK_GENERAL`, and `THREAT_INTELLIGENCE_INDICATOR`.
   - **Hard Compliance Gate**: Direct OFAC SDN listing match (Executive Order 13694) or verified phishing drainer signature instantly clamps score to ≤ 18 and triggers an **automatic REJECT**.
5. **Market Sentiment & Media Intelligence (15% Weight)**:
   - Queries `SENTIMENT_ANALYSIS_GENERAL`, `NEWS_SEARCH_GENERAL`, and `RESEARCH_QUERY_GENERAL`.
   - Synthesizes social sentiment polarity, fear & greed signals, recent media coverage, active lawsuits, and development roadmaps.

---

## 4. Institutional Scoring Scale & Listing Decisions

- **Composite Score (0–100)**:
  $$\text{Score} = \sum_{i=1}^5 (\text{Pillar Score}_i \times \text{Weight}_i)$$
- **Grading & Actionable Recommendations**:
  - **92–100 (AAA)**: `APPROVE` — Tier-1 Listing Recommended. Unrestricted spot & perpetual venue support up to 20x leverage.
  - **85–91 (AA)**: `APPROVE` — Standard Listing Recommended. Normal margin trading enabled.
  - **75–84 (A)**: `APPROVE (WITH SAFEGUARDS)` — Listing with safeguards. Cap initial perpetual leverage at 10x; require market maker spread SLA ≤ 0.25%.
  - **60–74 (BBB)**: `CONDITIONAL` — Requires designated market maker commitment of minimum $2.5M depth before trading launch; no margin trading for first 30 days.
  - **45–59 (CCC)**: `DEFER` — Listing deferred; external audit re-certification and whale distribution remediation required.
  - **< 45 or Red Flag (D)**: `REJECT` — Critical security flaw, unverified drainer code, or OFAC sanctions match.

---

## 5. Live Interactive Demo Presets

Hackathon judges can test the live application at [https://telegraph-sentinel-ql8d.onrender.com/listing-desk](https://telegraph-sentinel-ql8d.onrender.com/listing-desk) using 1-click presets:

1. **`AAVE` (Aave Protocol)**:
   - **Verdict**: `APPROVE` (Score: **94/100**, Grade: **AAA**)
   - **Rationale**: Multi-billion TVL, top-tier audits, deep order book liquidity, zero sanctions flags.
2. **`UNI` (Uniswap Token)**:
   - **Verdict**: `APPROVE` (Score: **96/100**, Grade: **AAA**)
   - **Rationale**: Industry benchmark decentralized exchange token, clean compliance, minimal holder risk.
3. **`PEPE` (Pepe)**:
   - **Verdict**: `APPROVE` (Score: **84/100**, Grade: **A**)
   - **Rationale**: Renounced contract, high organic DEX liquidity, clean OFAC scan, elevated volatility penalty with prescribed 10x leverage cap.
4. **`TORN` (Tornado Cash)**:
   - **Verdict**: `REJECT` (Score: **18/100**, Grade: **D**)
   - **Rationale**: Direct OFAC SDN sanctions match under Executive Order 13694. Automatic regulatory block enforced.
5. **`INFERNO_DRAINER` (Phishing Drainer Exploit Contract)**:
   - **Verdict**: `REJECT` (Score: **5/100**, Grade: **D**)
   - **Rationale**: Critical threat signature detected. Unconstrained transferFrom sweep backdoor identified.
6. **Arbitrary Custom Tokens**:
   - Judges can enter any ticker (e.g. `LINK`, `ETH`, `SOL`, `BTC`) or custom smart contract address to evaluate dynamically.

---

## 6. Cryptographic Proof & Telegraph Verifiability

Every evaluation produces:
- **Individual Intent Receipts**: Miner ID (`#501`), Intent name, execution latency (ms), calibrated confidence score, and SHA-256 payload receipt hash.
- **Telegraph Audit Root Hash**:
  $$\text{RootHash} = \text{SHA256}(\text{Receipt}_1 : \text{Receipt}_2 : \dots : \text{Receipt}_{15} : \text{OverallScore})$$
- Verifiable proof block included in every exported Markdown and JSON dossier.

---

## 7. REST API Documentation

### Evaluate Token
```http
POST /api/v1/agent/listing-desk/evaluate
Content-Type: application/json

{
  "symbol": "AAVE",
  "name": "Aave Protocol",
  "contractAddress": "0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9",
  "chain": "Ethereum",
  "listingVenue": "Binance / Bybit Spot & Perp"
}
```

### Retrieve Presets
```http
GET /api/v1/agent/listing-desk/presets
```

### Retrieve History
```http
GET /api/v1/agent/listing-desk/history
```

### Download Diligence Dossier
```http
GET /api/v1/agent/listing-desk/report/:id?format=markdown
Accept: text/markdown
```

---

## 8. Value Accrual to the Telegraph Ecosystem

By deploying Sentinel Listing Desk:
1. **Utility & Volume Driver**: Each listing diligence run consumes **15 Telegraph miner calls**. An exchange evaluating 20 tokens per week drives 1,200+ authenticated on-chain and subnet intent queries monthly.
2. **Standardization**: Bridges off-chain institutional diligence requirements with Telegraph subnet cryptographic verification.
3. **Synergy with Track 1**: Directly runs alongside our Miner Gateway (`sentinel-risk-oracle` #501), demonstrating an end-to-end full-stack ecosystem implementation.
