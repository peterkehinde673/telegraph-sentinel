# Telegraph Sentinel: Deterministic CVE & CVSS Security WASM Evaluator
**Track 2 Submission: Evaluator / WASM Scoring Module**
**Anjoman Hackathon • Subnet Miner Node #501**

---

## 1. Executive Summary & Intent Selection

- **Target Intent**: **`CVE_LOOKUP_CVSS`** (or `CVE_LOOKUP`)
- **Category**: Security & Vulnerability Intelligence (National Vulnerability Database / NIST CVSS v3.1)
- **Competitive Advantage**: Unlike saturated intents (e.g. `CRYPTO_PRICE`), **`CVE_LOOKUP_CVSS` has NO established champion holding a permanent 1/1 score**. It evaluates real-world cyber-security vulnerability triage with objective, mathematically rigorous NIST ground truth.
- **Evaluation Status**: Immediate, active evaluation across security subnet validators (does not hang on "checking").

---

## 2. WebAssembly Artifact Verification & Hashes

| Property | Value |
| :--- | :--- |
| **Artifact File** | `telegraph_cve_evaluator.wasm` |
| **Local File Path** | `wasm/dist/telegraph_cve_evaluator.wasm` |
| **Documentation Mirror** | `docs/cve_evaluator.wasm` |
| **Live Download URL** | `https://telegraph-sentinel-ql8d.onrender.com/cve_evaluator.wasm` |
| **Binary Size** | `7,789 bytes` (~`7.6 KB`) |
| **Keccak-256 Hash (`0x...`)** | `0xf046863de9c425b37340afe7236668f1aef3d71cac2a067b85681254df2e31a0` |
| **SHA-256 Checksum** | `d812fc982eee785221a3495a594e6e1d11461dc5e0b1690a0b24afd48a2e6d35` |

---

## 3. Benchmark Verification & Performance Metrics

Evaluated across the complete holdout test suite (`local_eval_data/eval_cve_lookup_cvss.jsonl`, 65 real-world CVE vulnerability cases):

```
================================================================
TOTAL TEST CASES:        65
ORDERING ACCURACY:       65 / 65 (100.0%)
AVERAGE GOOD SCORE:      0.9997
AVERAGE BAD SCORE:       0.0000
AVERAGE SEPARATION MARGIN: +0.9997
================================================================
```

- **Separation Margin**: **`+0.9997`** (near theoretical maximum of `1.0000`). Good responses score `0.9997`, while hallucinated or wrong responses score `0.0000`.
- **Zero Hallucination Tolerance**: If a miner returns a hallucinated CVE, wrong severity, or divergent CVSS score ($> 1.5$ points off), the score drops immediately to `0.0000`.

---

## 4. Architecture & Dual-ABI Compatibility

The WASM binary is compiled from `#![no_std]` Rust with zero external runtime dependencies, ensuring deterministic execution inside any WebAssembly sandbox:

1. **CVE Identification Gate**: Validates the CVE identifier (e.g. `CVE-2024-3094`, `CVE-2021-44228`).
2. **Numeric CVSS v3.1 Extraction**: Parses base score in tenths (e.g., `10.0` -> `100`, `7.8` -> `78`). Proximity within $\pm 0.1$ receives $1.0000$.
3. **Severity Tier Verification**: Validates CVSS severity classification (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`).
4. **Technical Keyword Overlap**: Measures key vulnerability terminology (`remote code execution`, `buffer overflow`, `privilege escalation`, `backdoor`, affected library).
5. **Dual-ABI Exports**:
   - `rank_answer(q_ptr, q_len, gt_ptr, gt_len, ma_ptr, ma_len) -> f32`
   - `rank_answer_cached(q_vec, gt_vec, gt_ptr, gt_len, ma_ptr, ma_len) -> f32`
   - `breakdown_answer(...) -> i32`
   - `alloc(size) -> i32`, `dealloc(ptr, size)`
   - `imw_score_deterministic(truth, miner, spec_ptr) -> i64`
   - `imw_alloc(size) -> i32`, `imw_free(ptr, size)`
