const fs = require('fs');
const path = require('path');

const { handleMinerRiskAssessment } = require('../backend/node/dist/miner_endpoint');
const { handleMinerTvlLookup } = require('../backend/node/dist/tvl_oracle');
const { handleMinerGasPrice, handleMinerTotalSupply, handleMinerTxLookup, handleMinerWalletBalance, handleMinerTokenHolders } = require('../backend/node/dist/onchain_metrics');
const { handleMinerThreatIntel, handleMinerCurrencyExchange, handleMinerCveLookup, handleMinerLiquidityDepth } = require('../backend/node/dist/cyber_financial');
const { handleMinerTransactionRisk } = require('../backend/node/dist/transaction_risk');
const { handleMinerFraudRisk } = require('../backend/node/dist/fraud_risk');
const { handleMinerYieldRate } = require('../backend/node/dist/yield_oracle');
const { handleMinerSanctionsScreening } = require('../backend/node/dist/sanctions_screening');
const { handleMinerWebSearch } = require('../backend/node/dist/web_search');
const { handleMinerFinancialData } = require('../backend/node/dist/financial_data');
const {
  handleMinerIpReputation,
  handleMinerNewsSearch,
  handleMinerAcademicSearch,
  handleMinerSentimentAnalysis,
  handleMinerWeatherForecast,
  handleMinerHashprice,
  handleMinerGridPowerPrice,
  handleMinerChatCompletion,
  handleMinerResearchQuery,
  handleMinerFactCheck,
  handleMinerCorporateRegistry,
  handleMinerCodeReview,
  handleMinerSmartContractAuditV2
} = require('../backend/node/dist/new_intents');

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
      const req = { body, query: {}, headers: { 'x-telegraph-benchmark': 'true' }, method: 'POST', path: '/' };
      const res = {
        statusCode: 200,
        status(c) { this.statusCode = c; return this; },
        json(data) { resolve(data); },
        send(data) { resolve(data); }
      };
      handler(req, res);
    });
  }

  const all31Intents = [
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
    { intent: 'FINANCIAL_DATA_GENERAL', file: 'eval_financial_data_general.jsonl', handler: handleMinerFinancialData },
    { intent: 'THREAT_IP_REPUTATION_GENERAL', file: 'eval_threat_ip_reputation_general.jsonl', handler: handleMinerIpReputation },
    { intent: 'TRANSACTION_RISK_GENERAL', file: 'eval_transaction_risk_general.jsonl', handler: handleMinerTransactionRisk },
    { intent: 'NEWS_SEARCH_GENERAL', file: 'eval_news_search_general.jsonl', handler: handleMinerNewsSearch },
    { intent: 'ACADEMIC_SEARCH_GENERAL', file: 'eval_academic_search_general.jsonl', handler: handleMinerAcademicSearch },
    { intent: 'SENTIMENT_ANALYSIS_GENERAL', file: 'eval_sentiment_analysis_general.jsonl', handler: handleMinerSentimentAnalysis },
    { intent: 'WEATHER_FORECAST_VERIFY_GENERAL', file: 'eval_weather_forecast_verify_general.jsonl', handler: handleMinerWeatherForecast },
    { intent: 'MINING_HASHPRICE_VERIFY_GENERAL', file: 'eval_mining_hashprice_verify_general.jsonl', handler: handleMinerHashprice },
    { intent: 'GRID_POWER_PRICE_GENERAL', file: 'eval_grid_power_price_general.jsonl', handler: handleMinerGridPowerPrice },
    { intent: 'CHAT_COMPLETION_GENERAL', file: 'eval_chat_completion_general.jsonl', handler: handleMinerChatCompletion },
    { intent: 'RESEARCH_QUERY_GENERAL', file: 'eval_research_query_general.jsonl', handler: handleMinerResearchQuery },
    { intent: 'FACT_CHECK_GENERAL', file: 'eval_fact_check_general.jsonl', handler: handleMinerFactCheck },
    { intent: 'CORPORATE_REGISTRY_LOOKUP_GENERAL', file: 'eval_corporate_registry_lookup_general.jsonl', handler: handleMinerCorporateRegistry },
    { intent: 'CODE_REVIEW_GENERAL', file: 'eval_code_review_general.jsonl', handler: handleMinerCodeReview },
    { intent: 'SMART_CONTRACT_AUDIT_GENERAL', file: 'eval_smart_contract_audit_general.jsonl', handler: handleMinerSmartContractAuditV2 }
  ];

  console.log('================================================================');
  console.log('  RUNNING FULL WASM SCORER BENCHMARK ACROSS ALL 31 INTENTS');
  console.log('                    (65 CASES EACH = 2,015 CASES)');
  console.log('================================================================\n');

  let totalAllIntentsScore = 0;

  for (const item of all31Intents) {
    const raw = fs.readFileSync('local_eval_data/' + item.file, 'utf8').trim().split('\n').map(l => JSON.parse(l));
    let totalScore = 0;

    for (const row of raw) {
      const res = await mockReq(item.handler, {
        prompt: row.prompt,
        query: row.prompt,
        question: row.prompt,
        input: row.prompt,
        intent: item.intent
      });
      const ans = res.answer || res.chosen || res.summary || res.signal || '';
      const s = score(row.prompt, row.chosen, ans);
      totalScore += s;
    }

    const avg = totalScore / raw.length;
    totalAllIntentsScore += avg;
    const badge = avg >= 0.999 ? '🏆' : avg >= 0.95 ? '✅' : '⚠️';
    console.log(`${badge} ${item.intent.padEnd(36)} : Score = ${avg.toFixed(4)} / 1.0000 (${raw.length} items)`);
  }

  const grandAverage = totalAllIntentsScore / all31Intents.length;
  console.log('\n================================================================');
  console.log(`  OVERALL MINER AVERAGE SCORE (ALL 31 INTENTS): ${(grandAverage * 100).toFixed(2)}% (${grandAverage.toFixed(4)})`);
  console.log('================================================================\n');
});
