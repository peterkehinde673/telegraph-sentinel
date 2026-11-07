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
  console.warn('[EVALUATOR_WASM] Falling back to high-precision TypeScript comparator:', e.message);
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
 * Handles Telegraph Node batch evaluation requests for comparator modules.
 * Spec: POST with {"batch": [{"ground_truth_value": <i64>, "miner_value": <i64>, "spec": [<code: i64>, <tolerance: i64>]}, ...]}
 * Reply: 200 with {"results": [{"score": <int64>}, ...]}
 */
export function handleComparatorBatch(req: Request, res: Response): void {
  // Support GET for health-check / ping
  if (req.method === 'GET') {
    res.status(200).json({
      status: 'active',
      role: 'telegraph_comparator_runnable_endpoint',
      service: 'Telegraph Protocol Deterministic Comparator',
      wasm_module: 'telegraph_comparator.wasm',
      sha256: 'ff2c005de538ce9272e229a6841675cdb7923554cfe2b8ffa8b2d4f97c6dfdb3',
      keccak256: '0x774a443676cbeef02c4752d7fc4f3563edc43966ae8de11b1a81a2683509fa4b',
      exports: ['imw_score_deterministic', 'imw_alloc', 'imw_free'],
      reference_rules: ['0: Exact', '1: AbsTol (linear)', '2: RelTol (bps)', '3: PassFail']
    });
    return;
  }

  const batch = req.body?.batch;
  if (!Array.isArray(batch)) {
    res.status(400).json({
      error: 'Invalid batch format. Expected {"batch": [<question>, ...]}'
    });
    return;
  }

  const results = batch.map((item: any) => {
    try {
      const rawTruth = item.ground_truth_value ?? item.truth ?? 0;
      const rawMiner = item.miner_value ?? item.miner ?? 0;
      const spec = Array.isArray(item.spec) ? item.spec : [0, 0];

      const truth = BigInt(rawTruth);
      const miner = BigInt(rawMiner);
      const code = Number(spec[0] ?? 0);
      const tolerance = BigInt(spec[1] ?? 0);

      const score = scoreWithWasm(truth, miner, code, tolerance);
      return { score };
    } catch (err: any) {
      return { error: err.message || 'Malformed question item' };
    }
  });

  res.status(200).json({ results });
}
