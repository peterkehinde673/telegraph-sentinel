const fs = require('fs');
const path = require('path');

const wasmBuffer = fs.readFileSync('wasm/dist/telegraph_sentinel_scorer.wasm');

WebAssembly.instantiate(wasmBuffer, {}).then(async ({ instance }) => {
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

  console.log('Testing WASM comparator on evaluation files...');
  const files = fs.readdirSync('local_eval_data').filter(f => f.endsWith('.jsonl'));
  
  for (const f of files) {
    const lines = fs.readFileSync(path.join('local_eval_data', f), 'utf8').trim().split('\n');
    let selfScore = 0;
    for (const l of lines) {
      const item = JSON.parse(l);
      selfScore += score(item.prompt, item.chosen, item.chosen);
    }
    console.log(`- ${f}: Self-score = ${(selfScore / lines.length).toFixed(4)} (${lines.length} items)`);
  }
});
