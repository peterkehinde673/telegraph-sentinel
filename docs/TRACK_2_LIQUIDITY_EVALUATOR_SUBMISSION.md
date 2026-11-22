# Telegraph Sentinel: ABI v2 Float Adapter DEX Liquidity Depth Evaluator
**Track 2 Submission: Evaluator / WASM Scoring Module**
**Anjoman Hackathon • Subnet Miner Node #501 • Registration #177**

---

## 1. Executive Summary & Intent Selection

- **Target Registration**: **`#177`**
- **Target Intent**: **`LIQUIDITY_DEPTH_VERIFY`** / **`LIQUIDITY_DEPTH_VERIFY_GENERAL`**
- **Classification**: **`judgment`**
- **Module Architecture**: **Float Adapter (ABI version 2, WASI Command `wasm32-wasip1`)**
- **Entry Point**: `_start` (WASI CLI command reading `stdin`, outputting float score to `stdout`)
- **Host Exports**: `score(q_ptr, q_len, gt_ptr, gt_len, ma_ptr, ma_len) -> f32`, `alloc`, `dealloc`, `module_version() -> i32 { 2 }`
- **Custom Section**: `telegraph.adapter` containing `{"abi_version":2,"class":"float_adapter"}`
- **Rejection Fix**: Converted from retired comparator module to authoritative ABI v2 float adapter to satisfy Telegraph's judgment classification.

---

## 2. WebAssembly Artifact Verification & Hashes

| Property | Value |
| :--- | :--- |
| **Artifact File** | `liquidity_evaluator.wasm` / `telegraph_liquidity_evaluator.wasm` |
| **Local File Path** | `wasm/dist/telegraph_liquidity_evaluator.wasm` |
| **Documentation Mirror** | `docs/liquidity_evaluator.wasm` |
| **Public Gateway Path** | `backend/node/public/liquidity_evaluator.wasm` |
| **Live Download URL** | `https://telegraph-sentinel-ql8d.onrender.com/liquidity_evaluator.wasm` |
| **Legacy URL Mirror** | `https://telegraph-sentinel-ql8d.onrender.com/telegraph_comparator.wasm` |
| **Binary Size** | `83,100 bytes` (~`81.2 KB`) |
| **Keccak-256 Hash (`0x...`)** | `0x7739eefbcd4f47138a383812e45f10de8af0bd84d682ca8bb5354da94a18cb63` |
| **Raw Keccak-256 (32-byte hex)** | `7739eefbcd4f47138a383812e45f10de8af0bd84d682ca8bb5354da94a18cb63` |
| **SHA-256 Checksum** | `96b061d7be41e6256074321925ec86f41805164b8c3c6fccb2365d358f6c0ae7` |

---

## 3. Benchmark Verification & Performance Metrics

Evaluated across the complete holdout test suite (`local_eval_data/eval_liquidity_depth_verify_general.jsonl`, 65 real-world DEX liquidity depth verification cases):

```
================================================================
TOTAL TEST CASES:        65
ORDERING ACCURACY:       65 / 65 (100.0%)
AVERAGE CHOSEN SCORE:    0.9994
AVERAGE REJECTED SCORE:  0.0000
AVERAGE SEPARATION:      +0.9994
================================================================
```

- **Separation Margin**: **`+0.9994`** (near theoretical maximum of `1.0000`). Good responses score `0.9994`, while illiquid or hallucinated responses score `0.0000`.
- **Illiquidity & Error Gating**: If a miner claims a pool is illiquid or reports $50 when on-chain reserve telemetry confirms active multi-million dollar liquidity depth, score drops immediately to `0.0000`.

---

## 4. Architecture & Protocol Compliance

1. **Numeric Liquidity USD Extraction**: Parses exact USD depth values supporting integer, float, comma notation, and scale suffixes (`k`, `M`, `million`, `B`, `billion`).
2. **Relative Error Window**:
   - $\le 5\%$ error: $1.0000$
   - $\le 15\%$ error: $0.9500$
   - $\le 30\%$ error: $0.8000$
   - $> 75\%$ error: $0.0000$
3. **DEX Protocol & Asset Consistency**: Validates protocol names (`Uniswap V3`, `Curve`, `Aerodrome`, `Camelot`, `Raydium`, `Orca`) and pool asset tickers.
4. **Reserve Telemetry Overlap**: Checks for domain terms (`liquidity`, `depth`, `reserve`, `slippage`, `pool`).
5. **WASI Preview 1 Command (`_start`)**:
   - Accepts JSON payload on `stdin` (`{"prompt": "...", "chosen": "...", "rejected": "..."}` or `{"ground_truth": "...", "miner_answer": "..."}`).
   - Emits float score to `stdout` (`1.000000`).
