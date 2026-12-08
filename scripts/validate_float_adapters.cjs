const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { WASI } = require('wasi');

async function testAdapter(wasmPath, jsonlPath, adapterName) {
  console.log(`\n================================================================`);
  console.log(`  VALIDATING FLOAT ADAPTER: ${adapterName}`);
  console.log(`  Binary: ${wasmPath}`);
  console.log(`  Dataset: ${jsonlPath}`);
  console.log(`================================================================\n`);

  if (!fs.existsSync(wasmPath)) {
    throw new Error(`WASM file not found: ${wasmPath}`);
  }
  if (!fs.existsSync(jsonlPath)) {
    throw new Error(`Dataset not found: ${jsonlPath}`);
  }

  const wasmBuf = fs.readFileSync(wasmPath);

  // 1. Instantiation and Export Verification
  const wasi = new WASI({ version: 'preview1', args: [], env: {} });
  const { instance } = await WebAssembly.instantiate(wasmBuf, wasi.getImportObject());

  console.log('✓ WASM instantiation succeeded');
  console.log(`  module_version: ${instance.exports.module_version ? instance.exports.module_version() : 'N/A'}`);
  console.log(`  _start export: ${typeof instance.exports._start}`);
  console.log(`  score export: ${typeof instance.exports.score}`);
  console.log(`  alloc export: ${typeof instance.exports.alloc}`);
  console.log(`  dealloc export: ${typeof instance.exports.dealloc}`);

  if (instance.exports.rank_answer) {
    throw new Error('FAILED: rank_answer is exported! Must NOT be exported.');
  }
  if (instance.exports.imw_score_deterministic) {
    throw new Error('FAILED: imw_score_deterministic is exported! Must NOT be exported.');
  }

  // 2. Read evaluation lines
  const fileStream = fs.createReadStream(jsonlPath);
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let totalCases = 0;
  let correctlySeparated = 0;
  let totalChosenScore = 0;
  let totalRejectedScore = 0;

  for await (const line of rl) {
    if (!line.trim()) continue;
    const entry = JSON.parse(line);
    totalCases++;

    const prompt = entry.prompt || '';
    const chosen = entry.chosen || '';
    const rejected = entry.rejected || '';

    // Test score export on chosen
    const pBuf = Buffer.from(prompt, 'utf8');
    const cBuf = Buffer.from(chosen, 'utf8');
    const rBuf = Buffer.from(rejected, 'utf8');

    const pPtr = instance.exports.alloc(pBuf.length);
    new Uint8Array(instance.exports.memory.buffer).set(pBuf, pPtr);

    const cPtr = instance.exports.alloc(cBuf.length);
    new Uint8Array(instance.exports.memory.buffer).set(cBuf, cPtr);

    const chosenScore = instance.exports.score(pPtr, pBuf.length, cPtr, cBuf.length, cPtr, cBuf.length);

    const rPtr = instance.exports.alloc(rBuf.length);
    new Uint8Array(instance.exports.memory.buffer).set(rBuf, rPtr);

    const rejectedScore = instance.exports.score(pPtr, pBuf.length, cPtr, cBuf.length, rPtr, rBuf.length);

    totalChosenScore += chosenScore;
    totalRejectedScore += rejectedScore;

    if (chosenScore > rejectedScore) {
      correctlySeparated++;
    }

    if (totalCases <= 3 || totalCases === 65) {
      console.log(`  Case #${String(totalCases).padStart(2)}: chosen=${chosenScore.toFixed(4)} | rejected=${rejectedScore.toFixed(4)} -> ${chosenScore > rejectedScore ? 'PASS ✓' : 'FAIL ✗'}`);
    }
  }

  const accuracy = (correctlySeparated / totalCases) * 100;
  const avgChosen = totalChosenScore / totalCases;
  const avgRejected = totalRejectedScore / totalCases;
  const margin = avgChosen - avgRejected;

  console.log(`\n  Results for ${adapterName}:`);
  console.log(`  Total Cases:         ${totalCases}`);
  console.log(`  Accuracy (chosen > rej): ${correctlySeparated} / ${totalCases} (${accuracy.toFixed(1)}%)`);
  console.log(`  Average Chosen:      ${avgChosen.toFixed(4)}`);
  console.log(`  Average Rejected:    ${avgRejected.toFixed(4)}`);
  console.log(`  Separation Margin:   +${margin.toFixed(4)}`);

  if (accuracy !== 100) {
    throw new Error(`Accuracy below 100%: ${accuracy}%`);
  }
  console.log(`✓ PASS: ${adapterName} achieved 100.0% separation!\n`);
}

async function run() {
  await testAdapter(
    path.resolve(__dirname, '../wasm/cve_evaluator/target/wasm32-wasip1/release/telegraph_cve_evaluator.wasm'),
    path.resolve(__dirname, '../local_eval_data/eval_cve_lookup_cvss.jsonl'),
    'CVE_LOOKUP_CVSS (Registration #178)'
  );

  await testAdapter(
    path.resolve(__dirname, '../wasm/liquidity_evaluator/target/wasm32-wasip1/release/telegraph_liquidity_evaluator.wasm'),
    path.resolve(__dirname, '../local_eval_data/eval_liquidity_depth_verify_general.jsonl'),
    'LIQUIDITY_DEPTH_VERIFY (Registration #177)'
  );

  await testAdapter(
    path.resolve(__dirname, '../docs/sports_evaluator.wasm'),
    path.resolve(__dirname, '../local_eval_data/eval_sports_score_general.jsonl'),
    'SPORTS_SCORE_GENERAL (Track 2 Evaluator)'
  );
}

run().catch((err) => {
  console.error('Error during adapter validation:', err);
  process.exit(1);
});
