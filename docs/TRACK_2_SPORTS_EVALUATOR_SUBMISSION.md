# Telegraph Sentinel: ABI v2 Float Adapter Sports Score Evaluator
**Track 2 Submission: Evaluator / WASM Scoring Module**
**Anjoman Hackathon • Subnet Miner Node #6229 (`sentinel-risk-oracle`)**

---

## 1. Executive Summary & Intent Selection

- **Target Intent**: **`SPORTS_SCORE_GENERAL`** / **`SPORTS_SCORE`**
- **Classification**: **`float_adapter`**
- **Module Architecture**: **Float Adapter (ABI version 2, WASI Command `wasm32-wasip1`)**
- **Entry Point**: `_start` (WASI CLI command reading `stdin`, outputting float score to `stdout`)
- **Host Exports**: `score(q_ptr, q_len, gt_ptr, gt_len, ma_ptr, ma_len) -> f32`, `alloc`, `dealloc`, `module_version() -> i32 { 2 }`
- **Custom Section**: `telegraph.adapter` containing `{"abi_version":2,"class":"float_adapter"}`
- **Retired Exports**: Zero `rank_answer` / `imw_score_deterministic` exports.

---

## 2. WebAssembly Artifact Verification & Hashes

| Property | Value |
| :--- | :--- |
| **Artifact File** | `sports_evaluator.wasm` / `telegraph_sports_evaluator.wasm` |
| **Local File Path** | `wasm/dist/telegraph_sports_evaluator.wasm` |
| **Documentation Mirror** | `docs/sports_evaluator.wasm` |
| **Public Gateway Path** | `backend/node/public/sports_evaluator.wasm` |
| **Raw GitHub Download URL** | `https://raw.githubusercontent.com/peterkehinde673/telegraph-sentinel/main/docs/sports_evaluator.wasm` |
| **Live Render Download URL** | `https://telegraph-sentinel-ql8d.onrender.com/sports_evaluator.wasm` |
| **Runnable Endpoint** | `https://telegraph-sentinel-ql8d.onrender.com/runnable/sports` |
| **Binary Size** | `93,018 bytes` (~`90.8 KB`) |
| **Keccak-256 Hash (`0x...`)** | `0x60f588502da162312eb9efebf3287fe2f7f24383fdae4e4b31a0310354d3c17c` |
| **Raw Keccak-256 (32-byte hex)** | `60f588502da162312eb9efebf3287fe2f7f24383fdae4e4b31a0310354d3c17c` |
| **SHA-256 Checksum** | `f406ac87602a90a8c16cbdf923db0ee9539d7862b28eafbe5744854048f8169c` |

---

## 3. Benchmark Verification & Performance Metrics

Evaluated across the local holdout suite (`local_eval_data/eval_sports_score_general.jsonl`, 65 multi-league NBA, NFL, Premier League, Champions League, MLB, and NHL cases):

- **Accuracy (`chosen > rejected`)**: **65 / 65 (`100.0%`)**
- **Average Chosen Score**: **`0.9990`**
- **Average Rejected Score**: **`0.0000`**
- **Separation Margin**: **`+0.9990`**

---

## 4. Architecture & Scoring Gates

1. **Structured & Textual Score Extraction**: Parses JSON `home_score`/`away_score` fields and text scorelines (`114-108`, `3 - 1`, `2:1`, `114 to 108`, comma-separated team totals) while ignoring calendar dates, seasons, times, and numeric team names (`76ers`, `49ers`).
2. **Winner & Team-Score Alignment Gate**: Rejects reversed winner claims (`Boston Celtics defeated Los Angeles Lakers 114-108` vs `Los Angeles Lakers defeated Boston Celtics 114-108`) and team-score swaps with `0.0000`.
3. **Fixture Status Gate**: Rejects contradictions such as claiming a `Final` score for a `Postponed` or `Scheduled` fixture.
4. **Team / Fixture Overlap Check**: Requires matching team tokens against ground truth and query to block off-fixture hallucinations.
