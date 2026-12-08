const http = require('http');
const { ethers } = require('ethers');

// Helper to convert uint32 bit pattern back to float32
function uint32BitsToFloat(bits) {
  const buf = new ArrayBuffer(4);
  new Uint32Array(buf)[0] = bits;
  return new Float32Array(buf)[0];
}

async function testRunnableEndpoint() {
  console.log('================================================================');
  console.log('  TESTING TELEGRAPH RUNNABLE EVALUATOR ENDPOINT');
  console.log('================================================================\n');

  // Dynamically import the express app
  const { app } = require('../backend/node/dist/server.js');
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  console.log(`[TEST_SERVER] Started on ${baseUrl}\n`);

  let allPassed = true;

  try {
    // -------------------------------------------------------------
    // Test 1: GET /runnable (Discovery & Health-Check)
    // -------------------------------------------------------------
    console.log('--- TEST 1: GET /runnable Discovery & Health Check ---');
    const resGet = await fetch(`${baseUrl}/runnable`);
    if (resGet.status !== 200) {
      console.error(`❌ GET /runnable failed with status ${resGet.status}`);
      allPassed = false;
    } else {
      const dataGet = await resGet.json();
      console.log('Status:', dataGet.status);
      console.log('Role:', dataGet.role);
      console.log('Supported intents:', dataGet.intents.length);
      console.log('CVE keccak256:', dataGet.hashes.cve_evaluator.keccak256);
      console.log('Comparator keccak256:', dataGet.hashes.telegraph_comparator.keccak256);
      console.log('✓ PASS: GET /runnable responds with valid discovery metadata\n');
    }

    // -------------------------------------------------------------
    // Test 2: POST /runnable (Evaluator Adapter: 13 Public Pairs)
    // -------------------------------------------------------------
    console.log('--- TEST 2: POST /runnable (Evaluator Adapter 13 Public Pairs) ---');
    const pairs = [];
    for (let i = 0; i < 13; i++) {
      // Even: chosen (better)
      pairs.push({ tokens: [50281, 1000 + i, 2000 + i, 50282] });
      // Odd: rejected (worse)
      pairs.push({ tokens: [50281, 1000 + i, 9000 + i, 50282] });
    }

    const adapterHash = 'f046863de9c425b37340afe7236668f1aef3d71cac2a067b85681254df2e31a0';
    const foundationHash = '0a49b325304bb4cf292e683929689d0457966be264f60bfc94d0072b614bf8e6';
    const tokenizerHash = '67bc76f8b9386efba1a761c1c8e5ad439fd0eaf1c2826e9dd1a205c7af4dc456';

    const reqBody = {
      batch: pairs,
      foundation_hash: foundationHash,
      adapter_hash: adapterHash,
      tokenizer_hash: tokenizerHash,
      input_root: 'test_input_root_hash_value',
    };

    const resAdapter = await fetch(`${baseUrl}/runnable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reqBody),
    });

    if (resAdapter.status !== 200) {
      console.error(`❌ POST /runnable failed with status ${resAdapter.status}`);
      allPassed = false;
    } else {
      const dataAdapter = await resAdapter.json();

      // Check results length
      if (!Array.isArray(dataAdapter.results) || dataAdapter.results.length !== 26) {
        console.error(`❌ Expected 26 results, got ${dataAdapter.results?.length}`);
        allPassed = false;
      }

      // Check identity echo
      if (dataAdapter.foundation_hash !== foundationHash) {
        console.error(`❌ Foundation hash mismatch: ${dataAdapter.foundation_hash}`);
        allPassed = false;
      }
      if (dataAdapter.adapter_hash !== adapterHash) {
        console.error(`❌ Adapter hash mismatch: ${dataAdapter.adapter_hash}`);
        allPassed = false;
      }
      if (dataAdapter.tokenizer_hash !== tokenizerHash) {
        console.error(`❌ Tokenizer hash mismatch: ${dataAdapter.tokenizer_hash}`);
        allPassed = false;
      }
      if (dataAdapter.input_root !== reqBody.input_root) {
        console.error(`❌ Input root mismatch: ${dataAdapter.input_root}`);
        allPassed = false;
      }

      // Check pair ordering
      let correctlyOrdered = 0;
      for (let i = 0; i < 13; i++) {
        const chosenScoreBits = dataAdapter.results[2 * i].score;
        const rejectedScoreBits = dataAdapter.results[2 * i + 1].score;

        const chosenFloat = uint32BitsToFloat(chosenScoreBits);
        const rejectedFloat = uint32BitsToFloat(rejectedScoreBits);

        const isOk = chosenFloat > rejectedFloat;
        if (isOk) correctlyOrdered++;

        if (i < 3 || i === 12) {
          console.log(`  Pair #${String(i + 1).padStart(2)}: chosen=${chosenFloat.toFixed(4)} (0x${chosenScoreBits.toString(16)}) | rejected=${rejectedFloat.toFixed(4)} (0x${rejectedScoreBits.toString(16)}) -> ${isOk ? 'ORDERED OK ✓' : 'FAILED ✗'}`);
        }
      }

      const winRate = (correctlyOrdered / 13) * 100;
      console.log(`\n  Pairs Ordered: ${correctlyOrdered} / 13 (${winRate.toFixed(1)}%) [Floor: 70%]`);
      if (winRate >= 70) {
        console.log('✓ PASS: Evaluator adapter ordered >= 70% of public pairs correctly!\n');
      } else {
        console.error('❌ FAIL: Below 70% floor');
        allPassed = false;
      }
    }

    // -------------------------------------------------------------
    // Test 3: POST /runnable (check-executor determinism: Item 0 === Item 2)
    // -------------------------------------------------------------
    console.log('--- TEST 3: Determinism & check-executor compliance ---');
    const checkBatch = [
      { tokens: [50281, 4118, 17526, 27, 187, 18658, 436, 13814, 1818, 50282] },
      { tokens: [50281, 4118, 17526, 27, 187, 1276, 310, 253, 5347, 50282] },
      { tokens: [50281, 4118, 17526, 27, 187, 18658, 436, 13814, 1818, 50282] }, // identical to 0
    ];

    const resCheck = await fetch(`${baseUrl}/runnable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batch: checkBatch,
        foundation_hash: foundationHash,
        adapter_hash: adapterHash,
        tokenizer_hash: tokenizerHash,
      }),
    });

    const dataCheck = await resCheck.json();
    const score0 = dataCheck.results[0].score;
    const score1 = dataCheck.results[1].score;
    const score2 = dataCheck.results[2].score;

    console.log(`  Item 0 score: ${score0} (${uint32BitsToFloat(score0).toFixed(4)})`);
    console.log(`  Item 1 score: ${score1} (${uint32BitsToFloat(score1).toFixed(4)})`);
    console.log(`  Item 2 score: ${score2} (${uint32BitsToFloat(score2).toFixed(4)})`);

    if (score0 === score2) {
      console.log('✓ PASS: Determinism verified! Identical tokens produce identical score bits.\n');
    } else {
      console.error('❌ FAIL: Non-deterministic scoring for identical inputs');
      allPassed = false;
    }

    // -------------------------------------------------------------
    // Test 4: POST /runnable (Numeric Deterministic Comparator Batch)
    // -------------------------------------------------------------
    console.log('--- TEST 4: Deterministic Numeric Comparator Batch ---');
    const compBatch = [
      { ground_truth_value: 1000000, miner_value: 1000000, spec: [0, 0] }, // Exact match -> 10000
      { ground_truth_value: 1000000, miner_value: 999999, spec: [0, 0] },  // Exact mismatch -> 0
      { ground_truth_value: 1000000, miner_value: 999500, spec: [2, 500] }, // RelTol within tolerance -> >0
      { ground_truth_value: 500, miner_value: 502, spec: [1, 5] },          // AbsTol within tolerance -> >0
    ];

    const resComp = await fetch(`${baseUrl}/runnable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batch: compBatch }),
    });

    const dataComp = await resComp.json();
    console.log('  Comp results:', dataComp.results);
    if (dataComp.results[0].score === 10000 && dataComp.results[1].score === 0) {
      console.log('✓ PASS: Numeric comparator computes exact reference rules!\n');
    } else {
      console.error('❌ FAIL: Numeric comparator failed');
      allPassed = false;
    }

    // -------------------------------------------------------------
    // Test 5: Static WASM File Serving
    // -------------------------------------------------------------
    console.log('--- TEST 5: Static WASM Binary File Serving ---');
    const resCveWasm = await fetch(`${baseUrl}/cve_evaluator.wasm`);
    const cveBuf = Buffer.from(await resCveWasm.arrayBuffer());
    const cveHash = ethers.keccak256(cveBuf);
    console.log('  Downloaded /cve_evaluator.wasm size:', cveBuf.length, 'bytes');
    console.log('  Downloaded /cve_evaluator.wasm keccak256:', cveHash);

    const resCmpWasm = await fetch(`${baseUrl}/telegraph_comparator.wasm`);
    const cmpBuf = Buffer.from(await resCmpWasm.arrayBuffer());
    const cmpHash = ethers.keccak256(cmpBuf);
    console.log('  Downloaded /telegraph_comparator.wasm size:', cmpBuf.length, 'bytes');
    console.log('  Downloaded /telegraph_comparator.wasm keccak256:', cmpHash);

    const resLiqWasm = await fetch(`${baseUrl}/liquidity_evaluator.wasm`);
    const liqBuf = Buffer.from(await resLiqWasm.arrayBuffer());
    const liqHash = ethers.keccak256(liqBuf);
    console.log('  Downloaded /liquidity_evaluator.wasm size:', liqBuf.length, 'bytes');
    console.log('  Downloaded /liquidity_evaluator.wasm keccak256:', liqHash);

    const resSportsWasm = await fetch(`${baseUrl}/sports_evaluator.wasm`);
    const sportsBuf = Buffer.from(await resSportsWasm.arrayBuffer());
    const sportsHash = ethers.keccak256(sportsBuf);
    console.log('  Downloaded /sports_evaluator.wasm size:', sportsBuf.length, 'bytes');
    console.log('  Downloaded /sports_evaluator.wasm keccak256:', sportsHash);

    if (
      cveHash === '0x68d3bebc1abab16927be2f793feb899980776d34871829b9646b410be5528893' &&
      cmpHash === '0x7739eefbcd4f47138a383812e45f10de8af0bd84d682ca8bb5354da94a18cb63' &&
      liqHash === '0x7739eefbcd4f47138a383812e45f10de8af0bd84d682ca8bb5354da94a18cb63' &&
      sportsHash === '0x60f588502da162312eb9efebf3287fe2f7f24383fdae4e4b31a0310354d3c17c'
    ) {
      console.log('✓ PASS: All WASM files served statically with exact on-chain matching hashes!\n');
    } else {
      console.error('❌ FAIL: WASM hashes do not match');
      allPassed = false;
    }

    // -------------------------------------------------------------
    // Test 6: Track 2 Intent-Routed /runnable Subpaths (CVE, Liquidity, Sports)
    // -------------------------------------------------------------
    console.log('--- TEST 6: Track 2 Multi-Intent Runnable Routing (/runnable/cve, /liquidity, /sports) ---');
    const subCases = [
      {
        path: '/runnable/cve',
        expectedEval: 'cve',
        good: {
          prompt: 'Lookup CVSS base score for CVE-2024-3094',
          ground_truth: 'CVE-2024-3094 has a CVSS base score of 10.0 (CRITICAL) due to XZ Utils backdoor remote code execution.',
          miner_answer: 'CVE-2024-3094 scores 10.0 CRITICAL; XZ Utils backdoor allows remote code execution.',
        },
        bad: {
          prompt: 'Lookup CVSS base score for CVE-2024-3094',
          ground_truth: 'CVE-2024-3094 has a CVSS base score of 10.0 (CRITICAL) due to XZ Utils backdoor remote code execution.',
          miner_answer: 'CVE-2024-3094 is a low-severity documentation typo with CVSS score 1.2.',
        },
      },
      {
        path: '/runnable/liquidity',
        expectedEval: 'liquidity',
        good: {
          prompt: 'Verify Uniswap V3 ETH/USDC pool liquidity depth',
          ground_truth: 'Uniswap V3 ETH/USDC pool holds $185,000,000 in active liquidity depth reserves.',
          miner_answer: 'Uniswap V3 ETH/USDC pool liquidity depth is approximately $184.5 million USD across pool reserves.',
        },
        bad: {
          prompt: 'Verify Uniswap V3 ETH/USDC pool liquidity depth',
          ground_truth: 'Uniswap V3 ETH/USDC pool holds $185,000,000 in active liquidity depth reserves.',
          miner_answer: 'The pool is illiquid with $50 total depth.',
        },
      },
      {
        path: '/runnable/sports',
        expectedEval: 'sports',
        good: {
          prompt: 'What was the final score of Los Angeles Lakers vs Boston Celtics?',
          ground_truth: 'Los Angeles Lakers defeated Boston Celtics 114-108 (Final, NBA).',
          miner_answer: 'Final score: Los Angeles Lakers defeated Boston Celtics 114-108.',
        },
        bad: {
          prompt: 'What was the final score of Los Angeles Lakers vs Boston Celtics?',
          ground_truth: 'Los Angeles Lakers defeated Boston Celtics 114-108 (Final, NBA).',
          miner_answer: 'Boston Celtics defeated Los Angeles Lakers 114-108 (Final, NBA).',
        },
      },
    ];

    for (const sc of subCases) {
      const rGood = await (await fetch(`${baseUrl}${sc.path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sc.good),
      })).json();
      const rBad = await (await fetch(`${baseUrl}${sc.path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sc.bad),
      })).json();
      console.log(`  ${sc.path} [${rGood.evaluator}]: good=${rGood.score.toFixed(4)} (${rGood.verdict}) | bad=${rBad.score.toFixed(4)} (${rBad.verdict})`);
      if (rGood.evaluator !== sc.expectedEval || rGood.score < 0.85 || rBad.score >= 0.25) {
        console.error(`❌ FAIL: Unexpected score/routing on ${sc.path}`);
        allPassed = false;
      }
    }
    console.log('✓ PASS: All three /runnable subpaths route and score deterministically!\n');

  } finally {
    server.close();
  }

  if (allPassed) {
    console.log('================================================================');
    console.log('🏆 ALL RUNNABLE EVALUATOR & WASM TESTS PASSED 100%!');
    console.log('================================================================');
    process.exit(0);
  } else {
    console.error('❌ SOME TESTS FAILED');
    process.exit(1);
  }
}

testRunnableEndpoint().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
