# Telegraph Sentinel: ABI v2 Float Adapter CVE & CVSS Security Evaluator
**Track 2 Submission: Evaluator / WASM Scoring Module**
**Anjoman Hackathon • Subnet Miner Node #501 • Registration #178**

---

## 1. Executive Summary & Intent Selection

- **Target Registration**: **`#178`**
- **Target Intent**: **`CVE_LOOKUP_CVSS`** / **`CVE_LOOKUP`**
- **Classification**: **`hybrid`**
- **Module Architecture**: **Float Adapter (ABI version 2, WASI Command `wasm32-wasip1`)**
- **Entry Point**: `_start` (WASI CLI command reading `stdin`, outputting float score to `stdout`)
- **Host Exports**: `score(q_ptr, q_len, gt_ptr, gt_len, ma_ptr, ma_len) -> f32`, `alloc`, `dealloc`, `module_version() -> i32 { 2 }`
- **Custom Section**: `telegraph.adapter` containing `{"abi_version":2,"class":"float_adapter"}`
- **Retired Exports**: Zero `rank_answer` exports (100% compliant with Telegraph protocol retirement of legacy MiniLM scoring).

---

## 2. WebAssembly Artifact Verification & Hashes

| Property | Value |
| :--- | :--- |
| **Artifact File** | `cve_evaluator.wasm` / `telegraph_cve_evaluator.wasm` |
| **Local File Path** | `wasm/dist/telegraph_cve_evaluator.wasm` |
| **Documentation Mirror** | `docs/cve_evaluator.wasm` |
| **Public Gateway Path** | `backend/node/public/cve_evaluator.wasm` |
| **Live Download URL** | `https://telegraph-sentinel-ql8d.onrender.com/cve_evaluator.wasm` |
| **Binary Size** | `83,627 bytes` (~`81.7 KB`) |
| **Keccak-256 Hash (`0x...`)** | `0x68d3bebc1abab16927be2f793feb899980776d34871829b9646b410be5528893` |
| **Raw Keccak-256 (32-byte hex)** | `68d3bebc1abab16927be2f793feb899980776d34871829b9646b410be5528893` |
| **SHA-256 Checksum** | `f73ec63c085783e0711af3e50405a9807fb62973b98a4cc2fdafb57c086b0d7b` |

---

## 3. Benchmark Verification & Performance Metrics

Evaluated across the complete holdout test suite (`local_eval_data/eval_cve_lookup_cvss.jsonl`, 65 real-world CVE vulnerability cases):

```
================================================================
TOTAL TEST CASES:        65
ORDERING ACCURACY:       65 / 65 (100.0%)
AVERAGE CHOSEN SCORE:    0.9997
AVERAGE REJECTED SCORE:  0.0000
AVERAGE SEPARATION:      +0.9997
================================================================
```

- **Separation Margin**: **`+0.9997`** (near theoretical maximum of `1.0000`). Good responses score `0.9997`, while hallucinated or wrong responses score `0.0000`.
- **Zero Hallucination Tolerance**: If a miner returns a hallucinated CVE ID, wrong severity tier, or divergent CVSS score ($> 1.5$ points off), the score drops immediately to `0.0000`.

---

## 4. Architecture & Protocol Compliance

1. **CVE Identification Gate**: Validates the CVE identifier (e.g. `CVE-2024-3094`, `CVE-2021-44228`). Mismatched CVE ID immediately produces 0.0000.
2. **Numeric CVSS v3.1 Extraction**: Parses base score in tenths (e.g., `10.0` -> `100`, `7.8` -> `78`). Proximity within $\pm 0.1$ receives $1.0000$.
3. **Severity Tier Verification**: Validates CVSS severity classification (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`).
4. **Technical Keyword Overlap**: Measures key vulnerability terminology (`remote code execution`, `buffer overflow`, `privilege escalation`, `backdoor`, affected library).
5. **WASI Preview 1 Command (`_start`)**:
   - Accepts JSON payload on `stdin` (`{"prompt": "...", "chosen": "...", "rejected": "..."}` or `{"ground_truth": "...", "miner_answer": "..."}`).
   - Emits float score to `stdout` (`1.000000`).
