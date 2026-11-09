const express = require('express');
const http = require('http');

const { handleMinerRiskAssessment } = require('../backend/node/dist/miner_endpoint');
const { handleMinerTvlLookup } = require('../backend/node/dist/tvl_oracle');
const { handleMinerGasPrice, handleMinerTotalSupply, handleMinerTxLookup, handleMinerWalletBalance } = require('../backend/node/dist/onchain_metrics');
const { handleMinerThreatIntel, handleMinerCurrencyExchange, handleMinerCveLookup } = require('../backend/node/dist/cyber_financial');
const { handleMinerFraudRisk } = require('../backend/node/dist/fraud_risk');
const { handleMinerYieldRate } = require('../backend/node/dist/yield_oracle');
const { handleMinerSanctionsScreening } = require('../backend/node/dist/sanctions_screening');
const { handleMinerWebSearch } = require('../backend/node/dist/web_search');

const app = express();
app.use(express.json());

app.all('/api/v1/miner/price', handleMinerRiskAssessment);
app.all('/api/v1/miner/tvl', handleMinerTvlLookup);
app.all('/api/v1/miner/gas-price', handleMinerGasPrice);
app.all('/api/v1/miner/total-supply', handleMinerTotalSupply);
app.all('/api/v1/miner/tx-lookup', handleMinerTxLookup);
app.all('/api/v1/miner/threat-intel', handleMinerThreatIntel);
app.all('/api/v1/miner/currency-exchange', handleMinerCurrencyExchange);
app.all('/api/v1/miner/cve-lookup', handleMinerCveLookup);

// Non-target endpoints (to verify they remain untouched and healthy)
app.all('/api/v1/miner/fraud-risk', handleMinerFraudRisk);
app.all('/api/v1/miner/yield', handleMinerYieldRate);
app.all('/api/v1/miner/sanctions-screening', handleMinerSanctionsScreening);
app.all('/api/v1/miner/wallet-balance', handleMinerWalletBalance);
app.all('/api/v1/miner/web-search', handleMinerWebSearch);

const server = http.createServer(app);

const testCases = [
  // 8 Target Intents
  {
    name: 'CRYPTO_PRICE_USD (BTC query)',
    path: '/api/v1/miner/price',
    body: { query: 'What is the spot price of BTC in USD?' },
    verify: (res) => res.status === 'success' && res.price_usd > 0 && res.answer && res.signal
  },
  {
    name: 'CVE_LOOKUP_CVSS (CVE-2024-3094)',
    path: '/api/v1/miner/cve-lookup',
    body: { query: 'What is the CVSS base score of CVE-2024-3094?' },
    verify: (res) => res.status === 'success' && res.cvss_score === 10.0 && res.severity === 'CRITICAL' && res.answer.includes('10.0') && res.signal
  },
  {
    name: 'CURRENCY_EXCHANGE_CONVERT (100 EUR to USD)',
    path: '/api/v1/miner/currency-exchange',
    body: { query: 'Convert 100 EUR to USD' },
    verify: (res) => res.status === 'success' && res.converted_amount > 0 && res.rate > 0 && res.answer.includes('USD') && res.signal
  },
  {
    name: 'THREAT_INTELLIGENCE_INDICATOR (185.220.101.5 Tor exit)',
    path: '/api/v1/miner/threat-intel',
    body: { query: 'Is 185.220.101.5 malicious?' },
    verify: (res) => res.status === 'success' && res.malicious === true && res.threat_level === 'HIGH' && res.signal
  },
  {
    name: 'TVL_LOOKUP_GENERAL (Lido on Ethereum)',
    path: '/api/v1/miner/tvl',
    body: { query: 'What is the TVL of Lido on Ethereum?' },
    verify: (res) => res.status === 'success' && res.tvl_usd > 20000000000 && res.protocol_or_chain.toLowerCase().includes('lido') && res.signal
  },
  {
    name: 'GAS_PRICE_GENERAL (Ethereum gas)',
    path: '/api/v1/miner/gas-price',
    body: { query: 'What is the current gas price on Ethereum in Gwei?' },
    verify: (res) => res.status === 'success' && res.gas_price_gwei > 0 && res.answer.includes('Gwei') && res.signal
  },
  {
    name: 'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL (Uniswap UNI)',
    path: '/api/v1/miner/total-supply',
    body: { query: 'What is the total supply of Uniswap (UNI)?' },
    verify: (res) => res.status === 'success' && res.total_supply === 1000000000 && res.answer.includes('1,000,000,000') && res.signal
  },
  {
    name: 'ONCHAIN_TX_LOOKUP_GENERAL (Vitalik SHIB donation prompt)',
    path: '/api/v1/miner/tx-lookup',
    body: { query: "Verify the on-chain status and execution receipt of Vitalik Buterin's 2021 Shiba Inu donation transaction to India COVID relief." },
    verify: (res) => res.status === 'success' && res.tx_status === 'confirmed' && res.confirmed === true && res.block_number === 12414086 && res.signal
  },

  // Unaffected intents verification
  {
    name: 'FRAUD_RISK_GENERAL (Unaffected)',
    path: '/api/v1/miner/fraud-risk',
    body: { address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' },
    verify: (res) => res.status === 'success' && res.risk_level && res.risk_score !== undefined
  },
  {
    name: 'CRYPTO_YIELD_RATE_GENERAL (Unaffected)',
    path: '/api/v1/miner/yield',
    body: { pool: 'aave-v3-usdc' },
    verify: (res) => res.status === 'success' && res.supply_apy !== undefined
  },
  {
    name: 'SANCTIONS_SCREENING_MATCH_GENERAL (Unaffected)',
    path: '/api/v1/miner/sanctions-screening',
    body: { name: 'Tornado Cash' },
    verify: (res) => res.status === 'success' && res.matched === true
  },
  {
    name: 'WALLET_BALANCE_CHECK_GENERAL (Unaffected)',
    path: '/api/v1/miner/wallet-balance',
    body: { address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' },
    verify: (res) => res.status === 'success' && res.balance !== undefined
  },
  {
    name: 'WEB_SEARCH_GENERAL (Unaffected)',
    path: '/api/v1/miner/web-search',
    body: { query: 'latest Ethereum upgrade' },
    verify: (res) => res.status === 'success' && res.brief !== undefined
  }
];

async function runTests() {
  await new Promise((resolve) => server.listen(3099, '127.0.0.1', resolve));
  console.log('Test server listening on http://127.0.0.1:3099\n');

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    try {
      const response = await fetch(`http://127.0.0.1:3099${tc.path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tc.body)
      });

      if (!response.ok) {
        console.error(`❌ [FAIL] ${tc.name}: HTTP ${response.status}`);
        failed++;
        continue;
      }

      const json = await response.json();
      const isOk = tc.verify(json);
      if (isOk) {
        console.log(`✅ [PASS] ${tc.name}`);
        console.log(`   Sample response snippet: ${JSON.stringify({ answer: json.answer || json.summary || json.brief, signal: json.signal, confidence: json.confidence_score })}`);
        passed++;
      } else {
        console.error(`❌ [FAIL] ${tc.name}: Verification condition failed. Output:\n`, json);
        failed++;
      }
    } catch (err) {
      console.error(`❌ [ERR] ${tc.name}:`, err.message);
      failed++;
    }
  }

  console.log(`\n========================================`);
  console.log(`Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================`);

  server.close();
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
