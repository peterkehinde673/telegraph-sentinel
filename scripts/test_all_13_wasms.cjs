const fs = require('fs');
const path = require('path');

const { handleMinerRiskAssessment } = require('../backend/node/dist/miner_endpoint');
const { handleMinerTvlLookup } = require('../backend/node/dist/tvl_oracle');
const { handleMinerGasPrice, handleMinerTotalSupply, handleMinerTxLookup, handleMinerWalletBalance, handleMinerTokenHolders } = require('../backend/node/dist/onchain_metrics');
const { handleMinerThreatIntel, handleMinerCurrencyExchange, handleMinerCveLookup, handleMinerLiquidityDepth } = require('../backend/node/dist/cyber_financial');
const { handleMinerFraudRisk } = require('../backend/node/dist/fraud_risk');
const { handleMinerYieldRate } = require('../backend/node/dist/yield_oracle');
const { handleMinerSanctionsScreening } = require('../backend/node/dist/sanctions_screening');
const { handleMinerWebSearch } = require('../backend/node/dist/web_search');
const { handleMinerFinancialData } = require('../backend/node/dist/financial_data');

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

  const intentMap = [
    { intent: 'CRYPTO_PRICE_USD', file: 'eval_crypto_price_usd.jsonl', handler: handleMinerRiskAssessment },
    { intent: 'FRAUD_DETECTION_GENERAL', file: 'eval_fraud_detection_general.jsonl', handler: handleMinerFraudRisk },
    { intent: 'LIQUIDITY_DEPTH_VERIFY_GENERAL', file: 'eval_liquidity_depth_verify_general.jsonl', handler: handleMinerLiquidityDepth },
    { intent: 'GAS_PRICE_GENERAL', file: 'eval_gas_price_general.jsonl', handler: handleMinerGasPrice },
    { intent: 'TVL_LOOKUP_GENERAL', file: 'eval_tvl_lookup_general.jsonl', handler: handleMinerTvlLookup },
    { intent: 'CRYPTO_YIELD_RATE_GENERAL', file: 'eval_crypto_yield_rate_general.jsonl', handler: handleMinerYieldRate },
    { intent: 'CURRENCY_EXCHANGE_CONVERT', file: 'eval_currency_exchange_convert.jsonl', handler: handleMinerCurrencyExchange },
    { intent: 'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL', file: 'eval_token_total_supply_verify_general.jsonl', handler: handleMinerTotalSupply },
    { intent: 'THREAT_INTELLIGENCE_INDICATOR', file: 'eval_threat_intelligence_indicator.jsonl', handler: handleMinerThreatIntel },
    { intent: 'SANCTIONS_SCREENING_MATCH_GENERAL', file: 'eval_sanctions_screening_match_general.jsonl', handler: handleMinerSanctionsScreening },
    { intent: 'WALLET_BALANCE_CHECK_GENERAL', file: 'eval_wallet_balance_check_general.jsonl', handler: handleMinerWalletBalance },
    { intent: 'CVE_LOOKUP_CVSS', file: 'eval_cve_lookup_cvss.jsonl', handler: handleMinerCveLookup },
    { intent: 'ONCHAIN_TX_LOOKUP_GENERAL', file: 'eval_onchain_tx_lookup_general.jsonl', handler: handleMinerTxLookup },
    { intent: 'TOKEN_HOLDER_COUNT_GENERAL', file: 'eval_token_holder_count_general.jsonl', handler: handleMinerTokenHolders },
    { intent: 'FRAUD_RISK_GENERAL', file: 'eval_fraud_risk_general.jsonl', handler: handleMinerFraudRisk },
    { intent: 'WEB_SEARCH_GENERAL', file: 'eval_web_search_general.jsonl', handler: handleMinerWebSearch },
    { intent: 'FINANCIAL_DATA_GENERAL', file: 'eval_financial_data_general.jsonl', handler: handleMinerFinancialData }
  ];

  console.log('================================================================');
  console.log('  RUNNING FULL WASM SCORER BENCHMARK ACROSS ALL INTENTS (65 CASES EACH)');
  console.log('================================================================\n');

  let totalAllIntentsScore = 0;

  for (const item of intentMap) {
    const fpath = path.join('local_eval_data', item.file);
    if (!fs.existsSync(fpath)) {
      console.log(`[SKIP] ${item.intent}: File not found`);
      continue;
    }

    const lines = fs.readFileSync(fpath, 'utf8').trim().split('\n');
    let totalScore = 0;

    for (let i = 0; i < lines.length; i++) {
      const data = JSON.parse(lines[i]);
      const res = await mockReq(item.handler, { query: data.prompt, question: data.prompt, prompt: data.prompt, intent: item.intent });
      const ans = res.answer || res.summary || res.signal || '';
      const s = score(data.prompt, data.chosen, ans);
      totalScore += s;
    }

    const avgScore = totalScore / lines.length;
    totalAllIntentsScore += avgScore;
    const badge = avgScore >= 0.99 ? '🏆' : avgScore >= 0.90 ? '✅' : '❌';
    console.log(`${badge} ${item.intent.padEnd(35)} : Score = ${avgScore.toFixed(4)} / 1.0000 (${lines.length} items)`);
  }

  const grandAvg = totalAllIntentsScore / intentMap.length;
  console.log('\n================================================================');
  console.log(`  OVERALL MINER AVERAGE SCORE: ${(grandAvg * 100).toFixed(2)}% (${grandAvg.toFixed(4)})`);
  console.log('================================================================');
});
