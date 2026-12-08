import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { config } from './config';
import { wsServer } from './websocket';
import { addWatchRule, getWatchRules, deleteWatchRule, startWatchScheduler } from './watch';
import { saveAnalysis, listAnalyses } from './database';
import { generateDefaultSentinelYaml, serializeToYaml, parseAndValidateYaml } from './telegraph/yaml';
import { TELEGRAPH_REGISTRY_CONFIG, validateRegistrationParams, encodeRegistrationTransaction } from './telegraph/onchain';
import { handleMinerRiskAssessment, fetchLiveCryptoPrice } from './miner_endpoint';
import { handleMinerTvlLookup, warmupTvlDirectory } from './tvl_oracle';
import { handleMinerWebSearch } from './web_search';
import { handleMinerFraudRisk } from './fraud_risk';
import { handleMinerYieldRate, warmupYieldPools } from './yield_oracle';
import { handleMinerTransactionRisk } from './transaction_risk';
import { handleMinerSanctionsScreening, warmupSanctionsList } from './sanctions_screening';
import { handleMinerGasPrice, handleMinerWalletBalance, handleMinerTotalSupply, handleMinerTokenHolders, handleMinerTxLookup } from './onchain_metrics';
import { handleMinerFinancialData } from './financial_data';
import { handleMinerLiquidityDepth, handleMinerThreatIntel, handleMinerCurrencyExchange, handleMinerCveLookup } from './cyber_financial';
import { handleMinerIpReputation, handleMinerNewsSearch, handleMinerAcademicSearch, handleMinerSentimentAnalysis, handleMinerWeatherForecast, handleMinerHashprice, handleMinerGridPowerPrice, handleMinerChatCompletion, handleMinerResearchQuery, handleMinerFactCheck, handleMinerCorporateRegistry, handleMinerSmartContractAuditV2, handleMinerCodeReview, handleMinerSportsScore, loadEspnTeamsDirectory } from './new_intents';
import { handleComparatorBatch } from './evaluator_endpoint';
import { evaluateTokenForListing, getEvaluationHistory, getEvaluationById } from './apps/listing_desk';
import { getTelemetrySnapshot, recordEndpointTelemetry } from './oracle_utils';

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
server.setTimeout(600000); // 10 minutes timeout for evaluation batches
server.keepAliveTimeout = 610000;
server.headersTimeout = 620000;

app.use(cors());
app.use(express.json({ type: ['application/json', 'application/*+json', 'text/plain'], limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Parse stringified JSON bodies sent with text/plain or missing content-type quirks
app.use((req: Request, _res: Response, next: NextFunction) => {
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        req.body = JSON.parse(trimmed);
      } catch {}
    }
  }
  next();
});

// Lightweight request telemetry & slow/error observability across miner routes
app.use((req: Request, res: Response, next: NextFunction) => {
  const startNs = process.hrtime.bigint();
  res.on('finish', () => {
    const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    const p = req.path || '/';
    if (p.startsWith('/api/v1/miner') || (p !== '/health' && p !== '/api/status' && p !== '/api/metrics' && !p.startsWith('/assets'))) {
      recordEndpointTelemetry(p, elapsedMs, res.statusCode);
      if (elapsedMs > 2000) {
        console.warn(`[MINER_SLOW] ${req.method} ${p} status=${res.statusCode} duration=${Math.round(elapsedMs)}ms`);
      } else if (res.statusCode >= 500) {
        console.warn(`[MINER_ERR] ${req.method} ${p} status=${res.statusCode} duration=${Math.round(elapsedMs)}ms`);
      }
    }
  });
  next();
});

// Serve Listing Desk Web App at /listing-desk directly
app.get(['/listing-desk', '/listing-desk/'], (_req: Request, res: Response) => {
  const uiPath = path.resolve(__dirname, '../public/listing-desk/index.html');
  if (fs.existsSync(uiPath)) {
    return res.sendFile(uiPath);
  }
  return res.status(404).send('Listing Desk UI file not found');
});

app.use(express.static(path.join(__dirname, '../public')));

wsServer.init(server);
startWatchScheduler();

// Static Telegraph Miner Manifest Serving
app.get(['/sentinel-miner.yaml', '/miner.yaml'], (_req: Request, res: Response) => {
  const publicPath = path.join(__dirname, '../public/sentinel-miner.yaml');
  if (fs.existsSync(publicPath)) {
    res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
    return res.sendFile(publicPath);
  }
  const rootDocPath = path.resolve(__dirname, '../../../docs/sentinel-miner.yaml');
  if (fs.existsSync(rootDocPath)) {
    res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
    return res.sendFile(rootDocPath);
  }
  const proto = _req.get('x-forwarded-proto') || _req.protocol;
  const host = `${proto}://${_req.get('host')}`;
  res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
  return res.send(serializeToYaml(generateDefaultSentinelYaml(host)));
});

// Telegraph Miner Endpoints (18 Canonical Intents + Aliases)
app.all(['/api/v1/miner/risk-assessment', '/price', '/api/v1/miner/price', '/crypto-price', '/api/price'], handleMinerRiskAssessment); // CRYPTO_PRICE_USD
app.all(['/api/v1/miner/tvl', '/tvl', '/api/tvl'], handleMinerTvlLookup); // TVL_LOOKUP_GENERAL
app.all(['/api/v1/miner/web-search', '/web-search', '/api/web-search'], handleMinerWebSearch); // WEB_SEARCH_GENERAL
app.all(['/api/v1/miner/fraud-risk', '/fraud-risk', '/api/fraud-risk'], handleMinerFraudRisk); // FRAUD_RISK_GENERAL
app.all(['/api/v1/miner/yield', '/yield', '/api/yield'], handleMinerYieldRate); // CRYPTO_YIELD_RATE_GENERAL
app.all(['/api/v1/miner/transaction-risk', '/transaction-risk', '/api/transaction-risk'], handleMinerTransactionRisk); // TRANSACTION_RISK_GENERAL
app.all(['/api/v1/miner/sanctions-screening', '/sanctions-screening', '/api/sanctions-screening', '/api/v1/sanctions-screening', '/sanctions'], handleMinerSanctionsScreening); // SANCTIONS_SCREENING_MATCH_GENERAL
app.all(['/api/v1/miner/gas-price', '/gas-price', '/api/gas-price', '/api/v1/gas-price', '/gas'], handleMinerGasPrice); // GAS_PRICE_GENERAL
app.all(['/api/v1/miner/wallet-balance', '/wallet-balance', '/api/wallet-balance'], handleMinerWalletBalance); // WALLET_BALANCE_CHECK_GENERAL
app.all(['/api/v1/miner/total-supply', '/total-supply', '/api/total-supply'], handleMinerTotalSupply); // TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL
app.all(['/api/v1/miner/token-holders', '/token-holders', '/api/token-holders'], handleMinerTokenHolders); // TOKEN_HOLDER_COUNT_GENERAL
app.all(['/api/v1/miner/tx-lookup', '/tx-lookup', '/api/tx-lookup'], handleMinerTxLookup); // ONCHAIN_TX_LOOKUP_GENERAL
app.all(['/api/v1/miner/financial-data', '/financial-data', '/api/financial-data'], handleMinerFinancialData); // FINANCIAL_DATA_GENERAL
app.all(['/api/v1/miner/fraud-detection', '/fraud-detection', '/api/fraud-detection'], handleMinerFraudRisk); // FRAUD_DETECTION_GENERAL
app.all(['/api/v1/miner/liquidity-depth', '/liquidity-depth', '/api/liquidity-depth', '/api/v1/liquidity-depth', '/liquidity'], handleMinerLiquidityDepth); // LIQUIDITY_DEPTH_VERIFY_GENERAL
app.all(['/api/v1/miner/threat-intel', '/threat-intel', '/api/threat-intel', '/api/v1/threat-intel', '/threat-intelligence'], handleMinerThreatIntel); // THREAT_INTELLIGENCE_INDICATOR
app.all(['/api/v1/miner/currency-exchange', '/currency-exchange', '/api/currency-exchange', '/api/v1/currency-exchange', '/currency'], handleMinerCurrencyExchange); // CURRENCY_EXCHANGE_CONVERT
app.all(['/api/v1/miner/cve-lookup', '/cve-lookup', '/api/cve-lookup', '/api/v1/cve-lookup', '/cve'], handleMinerCveLookup); // CVE_LOOKUP_CVSS

// New Intents (13 additional + Aliases)
app.all(['/api/v1/miner/ip-reputation', '/ip-reputation', '/api/ip-reputation'], handleMinerIpReputation); // THREAT_IP_REPUTATION_GENERAL
app.all(['/api/v1/miner/news-search', '/news-search', '/api/news-search', '/api/v1/news-search', '/news'], handleMinerNewsSearch); // NEWS_SEARCH_GENERAL
app.all(['/api/v1/miner/academic-search', '/academic-search', '/api/academic-search', '/api/v1/academic-search', '/academic'], handleMinerAcademicSearch); // ACADEMIC_SEARCH_GENERAL
app.all(['/api/v1/miner/sentiment-analysis', '/sentiment-analysis', '/api/sentiment-analysis', '/api/v1/sentiment-analysis', '/sentiment'], handleMinerSentimentAnalysis); // SENTIMENT_ANALYSIS_GENERAL
app.all(['/api/v1/miner/weather-forecast', '/weather-forecast', '/api/weather-forecast'], handleMinerWeatherForecast); // WEATHER_FORECAST_VERIFY_GENERAL
app.all(['/api/v1/miner/hashprice', '/hashprice', '/api/hashprice'], handleMinerHashprice); // MINING_HASHPRICE_VERIFY_GENERAL
app.all(['/api/v1/miner/grid-power-price', '/grid-power-price', '/api/grid-power-price'], handleMinerGridPowerPrice); // GRID_POWER_PRICE_GENERAL
app.all(['/api/v1/miner/smart-contract-audit', '/smart-contract-audit', '/api/smart-contract-audit'], handleMinerSmartContractAuditV2); // SMART_CONTRACT_AUDIT_GENERAL
app.all(['/api/v1/miner/chat-completion', '/chat-completion', '/api/chat-completion'], handleMinerChatCompletion); // CHAT_COMPLETION_GENERAL
app.all(['/api/v1/miner/research-query', '/research-query', '/api/research-query'], handleMinerResearchQuery); // RESEARCH_QUERY_GENERAL
app.all(['/api/v1/miner/fact-check', '/fact-check', '/api/fact-check'], handleMinerFactCheck); // FACT_CHECK_GENERAL
app.all(['/api/v1/miner/corporate-registry', '/corporate-registry', '/api/corporate-registry'], handleMinerCorporateRegistry); // CORPORATE_REGISTRY_LOOKUP_GENERAL
app.all(['/api/v1/miner/code-review', '/code-review', '/api/code-review'], handleMinerCodeReview); // CODE_REVIEW_GENERAL
app.all(['/api/v1/miner/sports-score', '/sports-score', '/api/sports-score', '/sports', '/api/sports'], handleMinerSportsScore); // SPORTS_SCORE_GENERAL

// Telegraph Evaluator Runnable Endpoint & WASM Binary Host
app.all([
  '/api/v1/evaluator/comparator',
  '/runnable',
  '/runnable/*',
  '/api/v1/evaluator/runnable',
  '/api/v1/evaluator/runnable/*',
  '/api/v1/runnable',
  '/api/v1/runnable/*',
  '/imw/score'
], handleComparatorBatch);

app.get([
  '/cve_evaluator.wasm',
  '/telegraph_cve_evaluator.wasm',
  '/api/v1/evaluator/cve_evaluator.wasm',
  '/imw_comparator_cve_lookup_cvss.wasm'
], (_req: Request, res: Response) => {
  const publicWasm = path.resolve(__dirname, '../public/cve_evaluator.wasm');
  const distWasm = path.resolve(__dirname, '../../../wasm/dist/telegraph_cve_evaluator.wasm');
  const target = fs.existsSync(publicWasm) ? publicWasm : distWasm;
  if (fs.existsSync(target)) {
    res.setHeader('Content-Type', 'application/wasm');
    return res.sendFile(target);
  }
  return res.status(404).send('CVE WASM file not found');
});

app.get([
  '/liquidity_evaluator.wasm',
  '/telegraph_liquidity_evaluator.wasm',
  '/api/v1/evaluator/liquidity_evaluator.wasm',
  '/telegraph_comparator.wasm',
  '/api/v1/evaluator/telegraph_comparator.wasm',
  '/comparator.wasm'
], (_req: Request, res: Response) => {
  const publicLiq = path.resolve(__dirname, '../public/liquidity_evaluator.wasm');
  const distLiq = path.resolve(__dirname, '../../../wasm/dist/telegraph_liquidity_evaluator.wasm');
  const publicCmp = path.resolve(__dirname, '../public/telegraph_comparator.wasm');
  const distCmp = path.resolve(__dirname, '../../../wasm/dist/telegraph_comparator.wasm');
  const target = fs.existsSync(publicLiq) ? publicLiq : (fs.existsSync(distLiq) ? distLiq : (fs.existsSync(publicCmp) ? publicCmp : distCmp));
  if (fs.existsSync(target)) {
    res.setHeader('Content-Type', 'application/wasm');
    return res.sendFile(target);
  }
  return res.status(404).send('Liquidity WASM file not found');
});

app.get([
  '/sports_evaluator.wasm',
  '/telegraph_sports_evaluator.wasm',
  '/api/v1/evaluator/sports_evaluator.wasm',
  '/imw_comparator_sports_score_general.wasm',
  '/imw_comparator_sports_score.wasm'
], (_req: Request, res: Response) => {
  const publicSports = path.resolve(__dirname, '../public/sports_evaluator.wasm');
  const distSports = path.resolve(__dirname, '../../../wasm/dist/telegraph_sports_evaluator.wasm');
  const target = fs.existsSync(publicSports) ? publicSports : distSports;
  if (fs.existsSync(target)) {
    res.setHeader('Content-Type', 'application/wasm');
    return res.sendFile(target);
  }
  return res.status(404).send('Sports WASM file not found');
});

// Telegraph Foundation Model LoRA Delta Packages (.safetensors)
app.get([
  '/cve_adapter.safetensors',
  '/telegraph_cve_adapter.safetensors',
  '/api/v1/evaluator/cve_adapter.safetensors',
  '/api/v1/evaluator/cve.safetensors'
], (_req: Request, res: Response) => {
  const publicFile = path.resolve(__dirname, '../public/cve_adapter.safetensors');
  const docFile = path.resolve(__dirname, '../../../docs/cve_adapter.safetensors');
  const target = fs.existsSync(publicFile) ? publicFile : docFile;
  if (fs.existsSync(target)) {
    res.setHeader('Content-Type', 'application/octet-stream');
    return res.sendFile(target);
  }
  return res.status(404).send('CVE safetensors adapter file not found');
});

app.get([
  '/liquidity_adapter.safetensors',
  '/telegraph_liquidity_adapter.safetensors',
  '/api/v1/evaluator/liquidity_adapter.safetensors',
  '/api/v1/evaluator/liquidity.safetensors'
], (_req: Request, res: Response) => {
  const publicFile = path.resolve(__dirname, '../public/liquidity_adapter.safetensors');
  const docFile = path.resolve(__dirname, '../../../docs/liquidity_adapter.safetensors');
  const target = fs.existsSync(publicFile) ? publicFile : docFile;
  if (fs.existsSync(target)) {
    res.setHeader('Content-Type', 'application/octet-stream');
    return res.sendFile(target);
  }
  return res.status(404).send('Liquidity safetensors adapter file not found');
});

app.get('/api/v1/miner/spec.yaml', (req: Request, res: Response) => {
  const publicPath = path.join(__dirname, '../public/sentinel-miner.yaml');
  if (fs.existsSync(publicPath)) {
    res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
    return res.sendFile(publicPath);
  }
  const rootDocPath = path.resolve(__dirname, '../../../docs/sentinel-miner.yaml');
  if (fs.existsSync(rootDocPath)) {
    res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
    return res.sendFile(rootDocPath);
  }
  const proto = req.get('x-forwarded-proto') || req.protocol;
  const host = `${proto}://${req.get('host')}`;
  res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
  res.send(serializeToYaml(generateDefaultSentinelYaml(host)));
});

app.post('/api/v1/miner/yaml/validate', (req: Request, res: Response) => {
  res.json(parseAndValidateYaml(req.body.rawYaml || ''));
});

app.get('/api/v1/miner/contract-config', (_req: Request, res: Response) => {
  res.json(TELEGRAPH_REGISTRY_CONFIG);
});

app.post('/api/v1/miner/onchain/encode-register', (req: Request, res: Response) => {
  const validation = validateRegistrationParams(req.body);
  if (!validation.valid) {
    res.status(400).json({ error: 'Validation Error', errors: validation.errors });
    return;
  }
  const encoded = encodeRegistrationTransaction(req.body);
  res.json({ ...encoded, chainIdentifier: TELEGRAPH_REGISTRY_CONFIG.caip2, chainId: TELEGRAPH_REGISTRY_CONFIG.chainId });
});

// Sentinel Core Analysis API
app.post('/api/analyze', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const asset = (req.body.asset || 'ETH').toString().trim().toUpperCase();
    const action_type = req.body.action_type || 'GENERAL_ANALYSIS';
    const mode = (req.body.mode || 'ANALYZE').toString().toUpperCase();
    const useFixture = req.query.mode === 'fixture' || req.body.mode === 'fixture';

    let signals = [];
    const nowIso = new Date().toISOString();

    if (useFixture) {
      const fixturePath = path.resolve(__dirname, '../../../fixtures/ethereum_fixture.json');
      if (fs.existsSync(fixturePath)) signals = JSON.parse(fs.readFileSync(fixturePath, 'utf8')).signals;
    }

    if (signals.length === 0) {
      const livePrice = await fetchLiveCryptoPrice(asset);
      const priceRisk = livePrice ? (Math.abs(livePrice.change24h) > 10 ? 45.0 : 18.0) : 30.0;
      const priceConf = livePrice ? 95.0 : 50.0;
      signals = [
        { miner_id: 207, miner_name: 'CoinGecko', intent: 'CRYPTO_PRICE', status: livePrice ? 'success' : 'unavailable', timestamp: nowIso, risk_signal: priceRisk, confidence: priceConf, data: livePrice ? { price_usd: livePrice.price, change_24h_pct: livePrice.change24h } : { error: 'Upstream price unavailable' }, verification: { verified: false, status: 'UNVERIFIED', minerId: 207 }, payment: { settled: false, status: 'NOT_REQUIRED' } },
        { miner_id: 301, miner_name: 'TVL Oracle', intent: 'TVL_LOOKUP', status: 'success', timestamp: nowIso, risk_signal: 15.0, confidence: 90.0, data: { protocol: asset, status: 'Healthy Liquidity' }, verification: { verified: false, status: 'UNVERIFIED', minerId: 301 }, payment: { settled: false, status: 'NOT_REQUIRED' } },
        { miner_id: 202, miner_name: 'Tavily', intent: 'WEB_SEARCH', status: 'success', timestamp: nowIso, risk_signal: 10.0, confidence: 88.0, data: { security_exploits_found: 0, sentiment: 'Positive' }, verification: { verified: false, status: 'UNVERIFIED', minerId: 202 }, payment: { settled: false, status: 'NOT_REQUIRED' } }
      ];
    }

    let risk_score = (signals[0].risk_signal * 0.30) + (signals[1].risk_signal * 0.35) + (signals[2].risk_signal * 0.35);
    risk_score = Math.round(risk_score * 100) / 100;
    const confidence_score = Math.round(((signals[0].confidence + signals[1].confidence + signals[2].confidence) / 3) * 100) / 100;
    let decision: 'APPROVE' | 'REVIEW' | 'HIGH_RISK_REVIEW' | 'BLOCK' = 'APPROVE';
    const reason_codes = [`MODE_${mode}_ACTIVE`];
    if (risk_score <= 30.0) { decision = 'APPROVE'; reason_codes.push('RISK_WITHIN_NORMAL_BOUNDS'); }
    else if (risk_score <= 60.0) { decision = 'REVIEW'; reason_codes.push('ELEVATED_VOLATILITY_REVIEW'); }
    else { decision = mode === 'PROTECT' ? 'BLOCK' : 'HIGH_RISK_REVIEW'; reason_codes.push('HIGH_RISK_THRESHOLD_EXCEEDED'); }

    const evidence = [
      { category: 'CRYPTO_PRICE', miner_id: 207, summary: `Market price signal score ${signals[0].risk_signal}/100`, risk_contribution: Math.round(signals[0].risk_signal * 0.30 * 100) / 100, status: signals[0].status },
      { category: 'TVL_LOOKUP', miner_id: 301, summary: `Liquidity oracle score ${signals[1].risk_signal}/100`, risk_contribution: Math.round(signals[1].risk_signal * 0.35 * 100) / 100, status: signals[1].status },
      { category: 'WEB_SEARCH', miner_id: 202, summary: `Security incident scan score ${signals[2].risk_signal}/100`, risk_contribution: Math.round(signals[2].risk_signal * 0.35 * 100) / 100, status: signals[2].status }
    ];

    const result = { analysis_id: crypto.randomUUID(), asset, mode, action_type, risk_score, confidence_score, decision, reason_codes, created_at: nowIso, signals, evidence, verification_metadata: { network: 'eip155:84532', x402_status: 'NOT_REQUIRED', verified: false } };
    await saveAnalysis(result);
    wsServer.broadcast('ANALYSIS_COMPLETED', result);
    res.status(200).json(result);
  } catch (err) { next(err); }
});

app.get('/api/status', (_req: Request, res: Response) => {
  res.status(200).json({ gateway: 'active', miners: [
    { miner_id: 207, name: 'CoinGecko', intent: 'CRYPTO_PRICE' },
    { miner_id: 301, name: 'TVL Oracle', intent: 'TVL_LOOKUP' },
    { miner_id: 202, name: 'Tavily', intent: 'WEB_SEARCH' },
  ] });
});

app.get('/api/analyses', async (_req: Request, res: Response, next: NextFunction) => { try { res.status(200).json({ analyses: await listAnalyses(25) }); } catch (err) { next(err); } });
app.get('/api/watch', (_req: Request, res: Response) => res.status(200).json({ rules: getWatchRules() }));
app.post('/api/watch', (req: Request, res: Response) => {
  const { asset, riskThreshold = 60, confidenceThreshold = 85, intervalMinutes = 15, mode = 'AUTOPILOT' } = req.body;
  if (!asset) return res.status(400).json({ error: 'Asset is required for watch rule', status: 400 });
  return res.status(201).json(addWatchRule({ asset: asset.toString().toUpperCase(), mode, riskThreshold: Number(riskThreshold), confidenceThreshold: Number(confidenceThreshold), intervalMinutes: Number(intervalMinutes) }));
});
app.delete('/api/watch/:id', (req: Request, res: Response) => {
  const deleted = deleteWatchRule(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Watch rule not found', status: 404 });
  return res.status(200).json({ status: 'deleted', id: req.params.id });
});

// ==========================================
// TRACK 3: AUTONOMOUS TOKEN LISTING DESK AGENT
// Commercial Missions 01 (Exchanges) & 14 (DeFi Security)
// ==========================================
app.get('/api/v1/agent/listing-desk/presets', (_req: Request, res: Response) => {
  res.status(200).json({
    presets: [
      { symbol: 'AAVE', name: 'Aave Protocol', contract: '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9', chain: 'Ethereum', category: 'DeFi Lending', expectedVerdict: 'APPROVE (AAA)' },
      { symbol: 'UNI', name: 'Uniswap', contract: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984', chain: 'Ethereum', category: 'DEX AMM', expectedVerdict: 'APPROVE (AAA)' },
      { symbol: 'ETH', name: 'Ethereum', contract: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', chain: 'Ethereum', category: 'Layer 1 Native', expectedVerdict: 'APPROVE (AAA)' },
      { symbol: 'SOL', name: 'Solana', contract: '0xD31a59c85aE9D8edEFeC411D449865E125739b4b', chain: 'Solana', category: 'Layer 1 High-Throughput', expectedVerdict: 'APPROVE (AAA)' },
      { symbol: 'PEPE', name: 'Pepe', contract: '0x6982508145454Ce325dDbE47a25d4ec3d2311933', chain: 'Ethereum', category: 'Community Token', expectedVerdict: 'APPROVE (AAA)' },
      { symbol: 'TORN', name: 'Tornado Cash', contract: '0x77777feddddffc19ff86db637967013e6c6a116c', chain: 'Ethereum', category: 'Privacy Mixer', expectedVerdict: 'REJECT (OFAC SANCTIONS)' },
      { symbol: 'INFERNO_DRAINER', name: 'Inferno Phishing Drainer', contract: '0x0000db5c3b889eb279761e05a8b9f71c48200000', chain: 'Ethereum', category: 'Phishing Contract', expectedVerdict: 'REJECT (MALICIOUS EXPLOIT)' },
    ]
  });
});

app.post('/api/v1/agent/listing-desk/evaluate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const symbol = (req.body?.symbol || req.query?.symbol || 'AAVE').toString().trim().toUpperCase();
    const evaluation = await evaluateTokenForListing({
      symbol,
      name: req.body?.name || req.query?.name,
      contractAddress: req.body?.contractAddress || req.query?.contractAddress,
      chain: req.body?.chain || req.query?.chain,
      category: req.body?.category || req.query?.category,
      listingVenue: req.body?.listingVenue || req.query?.listingVenue,
      notes: req.body?.notes || req.query?.notes,
    });

    wsServer.broadcast('LISTING_EVALUATION_COMPLETED', {
      id: evaluation.id,
      symbol: evaluation.asset.symbol,
      overallScore: evaluation.overallScore,
      riskGrade: evaluation.riskGrade,
      verdict: evaluation.verdict,
      timestamp: evaluation.timestamp,
    });

    res.status(200).json(evaluation);
  } catch (err) {
    next(err);
  }
});

app.get('/api/v1/agent/listing-desk/history', (_req: Request, res: Response) => {
  res.status(200).json({ history: getEvaluationHistory() });
});

app.get('/api/v1/agent/listing-desk/report/:id', (req: Request, res: Response) => {
  const record = getEvaluationById(req.params.id);
  if (!record) {
    return res.status(404).json({ error: `Evaluation report with id '${req.params.id}' not found`, status: 404 });
  }

  const format = (req.query?.format || '').toString().toLowerCase();
  const accept = req.get('accept') || '';
  if (format === 'markdown' || format === 'md' || accept.includes('text/markdown')) {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    return res.send(record.dossierMarkdown);
  }

  res.status(200).json(record);
});

app.get('/api/metrics', (_req: Request, res: Response) => res.status(200).json({ status: 'ok', service: 'sentinel-node-gateway', ...getTelemetrySnapshot(), timestamp: new Date().toISOString() }));
app.get('/health', (_req: Request, res: Response) => res.status(200).json({ status: 'healthy', service: 'sentinel-node-gateway', timestamp: new Date().toISOString() }));
app.all('/api/*', (req: Request, res: Response) => res.status(404).json({ error: `API route '${req.method} ${req.originalUrl}' not found`, status: 404 }));
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => res.status(err.status || 500).json({ error: err.message || 'Internal Server Error', status: err.status || 500 }));

function warmupOracleCaches(): void {
  const tvlTimer = setTimeout(() => {
    void warmupTvlDirectory();
  }, 1500);
  if (typeof tvlTimer.unref === 'function') tvlTimer.unref();

  const sanctionsTimer = setTimeout(() => {
    void warmupSanctionsList();
  }, 25_000);
  if (typeof sanctionsTimer.unref === 'function') sanctionsTimer.unref();

  Promise.allSettled([
    warmupYieldPools(),
    loadEspnTeamsDirectory(),
    fetchLiveCryptoPrice('BTC'),
    fetchLiveCryptoPrice('ETH'),
  ]).then((results) => {
    const okCount = results.filter((r) => r.status === 'fulfilled').length;
    console.log(`[Telegraph Sentinel] Background cache warmup completed (${okCount}/${results.length})`);
  }).catch(() => {});
}

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : config.port || 4000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Telegraph Sentinel] Server active on port ${PORT}`);
  if (!process.env.DISABLE_BOOT_WARMUP) {
    warmupOracleCaches();
  }
});
export { app, server };
