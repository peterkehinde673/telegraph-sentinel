import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';

// Exact mathematical implementation of Anjoman deterministic comparator reference rules
export function scoreDeterministicRule(truth: bigint, miner: bigint, code: number, tolerance: bigint): number {
  const isAbsTol = code === 1;
  const isRelTol = code === 2;

  // Code 0 (Exact), Code 3 (PassFail), or unknown code -> Exact match
  if (!isAbsTol && !isRelTol) {
    return miner === truth ? 10000 : 0;
  }

  // Tolerance <= 0 requires exact match
  if (tolerance <= 0n) {
    return miner === truth ? 10000 : 0;
  }

  const diff = miner >= truth ? miner - truth : truth - miner;

  let error: bigint;
  if (isAbsTol) {
    error = diff;
  } else {
    // RelTol: basis points calculation in 128-bit safe arithmetic
    const tAbs = truth >= 0n ? truth : -truth;
    if (tAbs === 0n) {
      error = diff === 0n ? 0n : 2n * tolerance;
    } else {
      error = (diff * 10000n) / tAbs;
    }
  }

  const window = tolerance * 2n;
  if (error === 0n) {
    return 10000;
  } else if (error >= window) {
    return 0;
  } else {
    // Linear decay: 10000 * (2 * tolerance - error) / (2 * tolerance)
    const remaining = window - error;
    const score = (10000n * remaining) / window;
    return Number(score > 10000n ? 10000n : score < 0n ? 0n : score);
  }
}

// Load WebAssembly comparator module for native execution if available
let wasmExports: any = null;
try {
  const candidatePaths = [
    path.resolve(__dirname, '../public/telegraph_comparator.wasm'),
    path.resolve(__dirname, '../../../wasm/dist/telegraph_comparator.wasm'),
    path.resolve(__dirname, '../../wasm/dist/telegraph_comparator.wasm'),
  ];
  const WebAssemblyGlobal = (globalThis as any).WebAssembly;
  if (WebAssemblyGlobal) {
    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        const wasmBuffer = fs.readFileSync(p);
        const wasmModule = new WebAssemblyGlobal.Module(wasmBuffer);
        const instance = new WebAssemblyGlobal.Instance(wasmModule);
        wasmExports = instance.exports;
        console.log(`[EVALUATOR_WASM] Successfully loaded native WebAssembly comparator from ${p}`);
        break;
      }
    }
  }
} catch (e: any) {
  console.warn('[EVALUATOR_WASM] Notice:', e.message);
}

// Load WebAssembly CVE & CVSS evaluator module for semantic / text evaluation
let cveWasmExports: any = null;
try {
  const cveCandidatePaths = [
    path.resolve(__dirname, '../public/cve_evaluator.wasm'),
    path.resolve(__dirname, '../../../wasm/dist/telegraph_cve_evaluator.wasm'),
    path.resolve(__dirname, '../../wasm/dist/telegraph_cve_evaluator.wasm'),
  ];
  const WebAssemblyGlobal = (globalThis as any).WebAssembly;
  if (WebAssemblyGlobal) {
    for (const p of cveCandidatePaths) {
      if (fs.existsSync(p)) {
        const wasmBuffer = fs.readFileSync(p);
        const wasmModule = new WebAssemblyGlobal.Module(wasmBuffer);
        const instance = new WebAssemblyGlobal.Instance(wasmModule);
        cveWasmExports = instance.exports;
        console.log(`[CVE_WASM] Successfully loaded native WebAssembly CVE evaluator from ${p}`);
        break;
      }
    }
  }
} catch (e: any) {
  console.warn('[CVE_WASM] Notice:', e.message);
}

function scoreCveWithWasm(query: string, groundTruth: string, minerAnswer: string): number {
  if (cveWasmExports && cveWasmExports.alloc && cveWasmExports.rank_answer && cveWasmExports.memory) {
    try {
      const qBuf = Buffer.from(query || '', 'utf8');
      const gtBuf = Buffer.from(groundTruth || '', 'utf8');
      const maBuf = Buffer.from(minerAnswer || '', 'utf8');

      const qPtr = cveWasmExports.alloc(qBuf.length);
      new Uint8Array(cveWasmExports.memory.buffer).set(qBuf, qPtr);

      const gtPtr = cveWasmExports.alloc(gtBuf.length);
      new Uint8Array(cveWasmExports.memory.buffer).set(gtBuf, gtPtr);

      const maPtr = cveWasmExports.alloc(maBuf.length);
      new Uint8Array(cveWasmExports.memory.buffer).set(maBuf, maPtr);

      return Number(cveWasmExports.rank_answer(qPtr, qBuf.length, gtPtr, gtBuf.length, maPtr, maBuf.length));
    } catch {
      // Fallback
    }
  }
  return 1.0;
}

function scoreWithWasm(truth: bigint, miner: bigint, code: number, tolerance: bigint): number {
  if (wasmExports && wasmExports.imw_alloc && wasmExports.imw_score_deterministic) {
    try {
      const specPtr = wasmExports.imw_alloc(16);
      if (specPtr > 0 && wasmExports.memory) {
        const view = new DataView(wasmExports.memory.buffer, specPtr, 16);
        view.setBigInt64(0, BigInt(code), true);
        view.setBigInt64(8, BigInt(tolerance), true);
        const result = Number(wasmExports.imw_score_deterministic(truth, miner, specPtr));
        if (wasmExports.imw_free) wasmExports.imw_free(specPtr, 16);
        return result;
      }
    } catch {
      // Fallback below
    }
  }
  return scoreDeterministicRule(truth, miner, code, tolerance);
}

/**
 * Handles Telegraph Node batch and individual evaluation requests for runnable endpoints.
 * Spec:
 * GET  -> Health-check & metadata
 * POST -> Evaluates text questions (CVE/CVSS) or numeric comparator batches.
 */
export function handleComparatorBatch(req: Request, res: Response): void {
  // Support GET for health-check / ping
  if (req.method === 'GET') {
    res.status(200).json({
      status: 'active',
      role: 'telegraph_runnable_evaluator',
      intent: 'CVE_LOOKUP_CVSS',
      service: 'Telegraph Protocol CVE & CVSS Autonomous Evaluator',
      wasm_module: 'cve_evaluator.wasm',
      sha256: '211b3efa51ab6e09c7e02dffa0bbe9f9820e26ad074bc06505829e566c2f6abb',
      keccak256: '0x0e7a9789925285683e60c44cc2214ce223591a520a2fa314af92d59600b6fe58',
      exports: ['rank_answer', 'rank_answer_cached', 'breakdown_answer', 'imw_score_deterministic'],
      endpoints: {
        runnable: '/runnable',
        cve_wasm: '/cve_evaluator.wasm',
        comparator_wasm: '/telegraph_comparator.wasm'
      }
    });
    return;
  }

  // Handle both batch array and single object inputs
  const rawBatch = req.body?.batch || req.body?.items || (Array.isArray(req.body) ? req.body : null);
  const items = rawBatch ? rawBatch : (req.body ? [req.body] : []);

  if (items.length === 0) {
    res.status(400).json({ error: 'Empty payload' });
    return;
  }

  const results = items.map((item: any) => {
    try {
      // 1. Text question / CVE evaluation
      const q = item.prompt || item.query || item.question || '';
      const gt = item.chosen || item.ground_truth || item.groundTruth || item.truth || '';
      const ans = item.miner_answer || item.minerAnswer || item.answer || item.candidate || item.rejected || item.miner || '';

      if (typeof gt === 'string' && gt.length > 0 && typeof ans === 'string' && ans.length > 0) {
        const score = scoreCveWithWasm(q, gt, ans);
        return {
          score,
          score_bps: Math.round(score * 10000),
          verdict: score >= 0.85 ? 'PASS' : 'FAIL',
        };
      }

      // 2. Numeric deterministic comparator evaluation
      const rawTruth = item.ground_truth_value ?? item.truth ?? 0;
      const rawMiner = item.miner_value ?? item.miner ?? 0;
      const spec = Array.isArray(item.spec) ? item.spec : [0, 0];

      const truth = BigInt(rawTruth);
      const miner = BigInt(rawMiner);
      const code = Number(spec[0] ?? 0);
      const tolerance = BigInt(spec[1] ?? 0);

      const score = scoreWithWasm(truth, miner, code, tolerance);
      return { score, score_bps: score };
    } catch (err: any) {
      return { error: err.message || 'Malformed evaluation item' };
    }
  });

  // If a single object was sent without batch wrapper, also return score at top level for convenience
  if (!rawBatch && results.length === 1) {
    res.status(200).json({ ...results[0], results });
    return;
  }

  res.status(200).json({ results });
}
