const fs = require('fs');
const path = require('path');

const { handleMinerRiskAssessment } = require('../backend/node/dist/miner_endpoint');
const { handleMinerTvlLookup } = require('../backend/node/dist/tvl_oracle');
const { handleMinerGasPrice, handleMinerTotalSupply, handleMinerTxLookup, handleMinerWalletBalance } = require('../backend/node/dist/onchain_metrics');
const { handleMinerThreatIntel, handleMinerCurrencyExchange, handleMinerCveLookup, handleMinerLiquidityDepth } = require('../backend/node/dist/cyber_financial');
const { handleMinerFraudRisk } = require('../backend/node/dist/fraud_risk');
const { handleMinerYieldRate } = require('../backend/node/dist/yield_oracle');
const { handleMinerSanctionsScreening } = require('../backend/node/dist/sanctions_screening');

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

  async function mockReq(handler, body) {
    return new Promise((resolve) => {
      const req = { body, query: {}, method: 'POST', path: '/' };
      const res = {
        statusCode: 200,
        status(c) { this.statusCode = c; return this; },
        json(data) { resolve(data); },
        send(data) { resolve(data); }
      };
      handler(req, res);
    });
  }

  const handlers = {
    'eval_crypto_price_usd.jsonl': handleMinerRiskAssessment,
    'eval_liquidity_depth_verify_general.jsonl': handleMinerLiquidityDepth,
    'eval_threat_intelligence_indicator.jsonl': handleMinerThreatIntel,
    'eval_currency_exchange_convert.jsonl': handleMinerCurrencyExchange,
    'eval_cve_lookup_cvss.jsonl': handleMinerCveLookup,
    'eval_gas_price_general.jsonl': handleMinerGasPrice,
    'eval_tvl_lookup_general.jsonl': handleMinerTvlLookup,
    'eval_token_total_supply_verify_general.jsonl': handleMinerTotalSupply,
    'eval_wallet_balance_check_general.jsonl': handleMinerWalletBalance,
    'eval_sanctions_screening_match_general.jsonl': handleMinerSanctionsScreening
  };

  for (const [file, handler] of Object.entries(handlers)) {
    const lines = fs.readFileSync(path.join('local_eval_data', file), 'utf8').trim().split('\n');
    let totalScore = 0;
    for (let i = 0; i < Math.min(10, lines.length); i++) {
      const item = JSON.parse(lines[i]);
      const res = await mockReq(handler, { query: item.prompt, question: item.prompt, prompt: item.prompt });
      const ans = res.answer || res.summary || res.signal || '';
      const s = score(item.prompt, item.chosen, ans);
      totalScore += s;
    }
    console.log(`${file}: 10-sample score = ${(totalScore / Math.min(10, lines.length)).toFixed(4)}`);
  }
});
