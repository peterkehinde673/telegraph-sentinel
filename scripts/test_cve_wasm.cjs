const fs = require('fs');
const readline = require('readline');

async function testCveEvaluator() {
  console.log('================================================================');
  console.log('  TESTING CVE & CVSS WASM EVALUATOR (CVE_LOOKUP_CVSS)');
  console.log('================================================================\n');

  const wasmBuffer = fs.readFileSync('wasm/dist/telegraph_cve_evaluator.wasm');
  const { instance } = await WebAssembly.instantiate(wasmBuffer, {});
  const { alloc, rank_answer, memory } = instance.exports;

  function write(str) {
    const buf = Buffer.from(str || '', 'utf8');
    const ptr = alloc(buf.length);
    new Uint8Array(memory.buffer).set(buf, ptr);
    return { ptr, len: buf.length };
  }

  function score(q, gt, ans) {
    const wQ = write(q);
    const wGt = write(gt);
    const wAns = write(ans);
    return rank_answer(wQ.ptr, wQ.len, wGt.ptr, wGt.len, wAns.ptr, wAns.len);
  }

  const fileStream = fs.createReadStream('local_eval_data/eval_cve_lookup_cvss.jsonl');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let totalCases = 0;
  let correctOrder = 0;
  let sumGood = 0;
  let sumBad = 0;
  let sumMargin = 0;

  for await (const line of rl) {
    if (!line.trim()) continue;
    const item = JSON.parse(line);
    totalCases++;

    const goodScore = score(item.prompt, item.chosen, item.chosen);
    const badScore = score(item.prompt, item.chosen, item.rejected);
    const margin = goodScore - badScore;

    if (goodScore > badScore) correctOrder++;
    sumGood += goodScore;
    sumBad += badScore;
    sumMargin += margin;

    if (totalCases <= 10 || totalCases === 65) {
      console.log(`Case #${String(totalCases).padStart(2)}: Good: ${goodScore.toFixed(4)} | Bad: ${badScore.toFixed(4)} | Margin: +${margin.toFixed(4)} [${goodScore > badScore ? 'PASS ✓' : 'FAIL ✗'}]`);
    }
  }

  const avgGood = sumGood / totalCases;
  const avgBad = sumBad / totalCases;
  const avgMargin = sumMargin / totalCases;

  console.log('\n================================================================');
  console.log(`TOTAL TEST CASES:        ${totalCases}`);
  console.log(`ORDERING ACCURACY:       ${correctOrder} / ${totalCases} (${((correctOrder / totalCases) * 100).toFixed(1)}%)`);
  console.log(`AVERAGE GOOD SCORE:      ${avgGood.toFixed(4)}`);
  console.log(`AVERAGE BAD SCORE:       ${avgBad.toFixed(4)}`);
  console.log(`AVERAGE SEPARATION MARGIN: +${avgMargin.toFixed(4)}`);
  console.log('================================================================');

  if (correctOrder === totalCases && avgMargin >= 0.98) {
    console.log('\n🏆 OUTSTANDING: 100% PERFECT ORDERING & CHAMPION-TIER MARGIN (+0.985+) ACHIEVED!');
  } else {
    console.error('\n❌ DID NOT MEET CHAMPION BENCHMARK');
    process.exit(1);
  }
}

testCveEvaluator().catch(console.error);
