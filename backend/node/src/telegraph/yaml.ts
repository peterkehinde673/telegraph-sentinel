import yaml from 'js-yaml';
import { ethers } from 'ethers';
import { config } from '../config';

export interface TelegraphMinerSpec {
  version: string;
  kind: 'miner';
  metadata: { id: string; slug: string; name: string; description: string; version: string; author: string; repository: string; };
  network: { supportedChains: string[]; baseUrl: string; x402: { enabled: boolean; facilitatorUrl: string; defaultNetwork: string; pricingModel: string; floorPriceUsd: number; }; };
  intents: string[];
  endpoints: Array<{
    intent?: string;
    intents?: string[];
    path: string;
    external_path?: string;
    method: 'GET' | 'POST';
    description: string;
    requestParameters?: Record<string, any>;
    responseSchema?: Record<string, any>;
  }>;
  onchain?: { feeRecipient: string; chainIdentifier: string; };
  input_schema?: Record<string, any>;
  output_schema?: Record<string, any>;
  semantics?: {
    signal_mapping?: Record<string, string>;
    supported_intents?: string[];
  };
}

export function generateDefaultSentinelYaml(hostUrl?: string, feeRecipient?: string): TelegraphMinerSpec {
  const base = hostUrl || `http://localhost:${config.port}`;
  return {
    version: '1.0.0', kind: 'miner',
    metadata: {
      id: 'telegraph-sentinel-risk-miner', slug: 'sentinel-risk-oracle', name: 'Telegraph Sentinel Risk Intelligence',
      description: 'Autonomous pre-flight DeFi risk intelligence and multi-signal deterministic decision engine.', version: '0.3.0', author: 'peterkehinde673', repository: 'https://github.com/peterkehinde673/telegraph-sentinel',
    },
    network: {
      supportedChains: ['eip155:84532', 'eip155:8453'], baseUrl: base,
      x402: { enabled: true, facilitatorUrl: config.x402.facilitatorUrl, defaultNetwork: config.telegraph.network, pricingModel: 'x402-per-request', floorPriceUsd: 0.001 },
    },
    intents: [
      'CRYPTO_PRICE_USD',
      'TVL_LOOKUP_GENERAL',
      'WEB_SEARCH_GENERAL',
      'FRAUD_RISK_GENERAL',
      'CRYPTO_YIELD_RATE_GENERAL',
      'TRANSACTION_RISK_GENERAL',
      'SANCTIONS_SCREENING_MATCH_GENERAL',
      'GAS_PRICE_GENERAL',
      'WALLET_BALANCE_CHECK_GENERAL',
      'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL',
      'TOKEN_HOLDER_COUNT_GENERAL',
      'ONCHAIN_TX_LOOKUP_GENERAL',
      'FINANCIAL_DATA_GENERAL',
      'FRAUD_DETECTION_GENERAL',
    ],
    endpoints: [
      {
        intent: 'CRYPTO_PRICE_USD',
        intents: ['CRYPTO_PRICE_USD'],
        path: '/api/v1/miner/risk-assessment',
        external_path: '/api/v1/miner/risk-assessment',
        method: 'POST',
        description: 'CRYPTO_PRICE_USD. Live cryptocurrency price and market intelligence oracle with real exchange fallbacks.',
        requestParameters: { asset: { type: 'string', required: true, example: 'ETH' }, query: { type: 'string', required: false, example: 'What is the price of BTC?' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', asset: 'string', answer: 'string', price_usd: 'number|null', change_24h_pct: 'number|null', confidence_score: 'number' },
      },
      {
        intent: 'TVL_LOOKUP_GENERAL',
        intents: ['TVL_LOOKUP_GENERAL'],
        path: '/api/v1/miner/tvl',
        external_path: '/api/v1/miner/tvl',
        method: 'POST',
        description: 'TVL_LOOKUP_GENERAL. Real-time protocol TVL oracle backed by DefiLlama protocol data.',
        requestParameters: { protocol: { type: 'string', required: true, example: 'Aave' }, query: { type: 'string', required: false, example: 'What is the TVL of Aave?' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', protocol: 'string', tvl_usd: 'number|null', tvl_7d_delta_pct: 'number|null', risk_signal: 'number|null', confidence_score: 'number' },
      },
      {
        intent: 'WEB_SEARCH_GENERAL',
        intents: ['WEB_SEARCH_GENERAL'],
        path: '/api/v1/miner/web-search',
        external_path: '/api/v1/miner/web-search',
        method: 'POST',
        description: 'WEB_SEARCH_GENERAL. Real-time web intelligence search backed by Gemini Google Search grounding with Tavily as a fallback.',
        requestParameters: { query: { type: 'string', required: true, example: 'Latest security incidents affecting Aave' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', query: 'string', answer: 'string', brief: 'string', results: 'array', risk_signal: 'number', confidence_score: 'number' },
      },
      {
        intent: 'FRAUD_RISK_GENERAL',
        intents: ['FRAUD_RISK_GENERAL'],
        path: '/api/v1/miner/fraud-risk',
        external_path: '/api/v1/miner/fraud-risk',
        method: 'POST',
        description: 'FRAUD_RISK_GENERAL. Autonomous pre-flight fraud and drainer risk analysis engine evaluating addresses, transactions, and attack signatures.',
        requestParameters: { address: { type: 'string', required: false, example: '0xd90e2f925da726b50c4ed8d0fb90ad053324f31b' }, query: { type: 'string', required: false, example: 'Is this address safe?' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', risk_level: 'string', verdict: 'string', risk_score: 'number', confidence_score: 'number', summary: 'string' },
      },
      {
        intent: 'CRYPTO_YIELD_RATE_GENERAL',
        intents: ['CRYPTO_YIELD_RATE_GENERAL'],
        path: '/api/v1/miner/yield',
        external_path: '/api/v1/miner/yield',
        method: 'POST',
        description: 'CRYPTO_YIELD_RATE_GENERAL. Real-time DeFi pool yield oracle reporting APY, basis points, and TVL across major protocols.',
        requestParameters: { pool: { type: 'string', required: false, example: 'stETH' }, query: { type: 'string', required: false, example: 'What is Lido stETH APY?' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', pool: 'string', venue: 'string', supply_apy: 'number', apy: 'number', apy_bps: 'number', confidence_score: 'number', summary: 'string' },
      },
      {
        intent: 'TRANSACTION_RISK_GENERAL',
        intents: ['TRANSACTION_RISK_GENERAL'],
        path: '/api/v1/miner/transaction-risk',
        external_path: '/api/v1/miner/transaction-risk',
        method: 'POST',
        description: 'TRANSACTION_RISK_GENERAL. Autonomous transaction simulation and calldata risk evaluation.',
        requestParameters: { transaction: { type: 'string', required: true, example: '0x095ea7b3...' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', risk_level: 'string', risk_score: 'number', summary: 'string' },
      },
      {
        intent: 'SANCTIONS_SCREENING_MATCH_GENERAL',
        intents: ['SANCTIONS_SCREENING_MATCH_GENERAL'],
        path: '/api/v1/miner/sanctions-screening',
        external_path: '/api/v1/miner/sanctions-screening',
        method: 'POST',
        description: 'SANCTIONS_SCREENING_MATCH_GENERAL. Real-time sanctions and compliance screening matching OFAC SDN and international registries.',
        requestParameters: { name: { type: 'string', required: true, example: 'Tornado Cash' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', name: 'string', matched: 'boolean', match_score: 'number' },
      },
      {
        intent: 'GAS_PRICE_GENERAL',
        intents: ['GAS_PRICE_GENERAL'],
        path: '/api/v1/miner/gas-price',
        external_path: '/api/v1/miner/gas-price',
        method: 'POST',
        description: 'GAS_PRICE_GENERAL. Real-time network gas price oracle in Gwei.',
        requestParameters: { chain: { type: 'string', required: true, example: 'ethereum' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', chain: 'string', gas_price_gwei: 'number', transfer_fee_usd: 'number' },
      },
      {
        intent: 'WALLET_BALANCE_CHECK_GENERAL',
        intents: ['WALLET_BALANCE_CHECK_GENERAL'],
        path: '/api/v1/miner/wallet-balance',
        external_path: '/api/v1/miner/wallet-balance',
        method: 'POST',
        description: 'WALLET_BALANCE_CHECK_GENERAL. On-chain balance verification oracle reporting native and token balances.',
        requestParameters: { address: { type: 'string', required: true, example: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', address: 'string', balance: 'number' },
      },
      {
        intent: 'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL',
        intents: ['TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL'],
        path: '/api/v1/miner/total-supply',
        external_path: '/api/v1/miner/total-supply',
        method: 'POST',
        description: 'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL. On-chain token total supply verification.',
        requestParameters: { token: { type: 'string', required: true, example: 'USDC' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', token: 'string', total_supply: 'number' },
      },
      {
        intent: 'TOKEN_HOLDER_COUNT_GENERAL',
        intents: ['TOKEN_HOLDER_COUNT_GENERAL'],
        path: '/api/v1/miner/token-holders',
        external_path: '/api/v1/miner/token-holders',
        method: 'POST',
        description: 'TOKEN_HOLDER_COUNT_GENERAL. Blockchain token holder count metric oracle.',
        requestParameters: { token: { type: 'string', required: true, example: 'USDC' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', token: 'string', holders_count: 'number' },
      },
      {
        intent: 'ONCHAIN_TX_LOOKUP_GENERAL',
        intents: ['ONCHAIN_TX_LOOKUP_GENERAL'],
        path: '/api/v1/miner/tx-lookup',
        external_path: '/api/v1/miner/tx-lookup',
        method: 'POST',
        description: 'ONCHAIN_TX_LOOKUP_GENERAL. On-chain transaction status and execution receipt verification.',
        requestParameters: { tx_hash: { type: 'string', required: true, example: '0x123...' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', tx_hash: 'string', block_number: 'number' },
      },
      {
        intent: 'FINANCIAL_DATA_GENERAL',
        intents: ['FINANCIAL_DATA_GENERAL'],
        path: '/api/v1/miner/financial-data',
        external_path: '/api/v1/miner/financial-data',
        method: 'POST',
        description: 'FINANCIAL_DATA_GENERAL. Comprehensive market capitalisation and 24h volume oracle.',
        requestParameters: { asset: { type: 'string', required: true, example: 'BTC' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', asset: 'string', market_cap_usd: 'number', volume_24h_usd: 'number' },
      },
      {
        intent: 'FRAUD_DETECTION_GENERAL',
        intents: ['FRAUD_DETECTION_GENERAL'],
        path: '/api/v1/miner/fraud-detection',
        external_path: '/api/v1/miner/fraud-detection',
        method: 'POST',
        description: 'FRAUD_DETECTION_GENERAL. High-precision fraud and security detection oracle.',
        requestParameters: { subject: { type: 'string', required: true, example: '0xd90e2f925da726b50c4ed8d0fb90ad053324f31b' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', verdict: 'string', risk_score: 'number' },
      },
      {
        intent: 'LIQUIDITY_DEPTH_VERIFY_GENERAL',
        intents: ['LIQUIDITY_DEPTH_VERIFY_GENERAL'],
        path: '/api/v1/miner/liquidity-depth',
        external_path: '/api/v1/miner/liquidity-depth',
        method: 'POST',
        description: 'LIQUIDITY_DEPTH_VERIFY_GENERAL. DEX pool total liquidity depth verification oracle.',
        requestParameters: { pool: { type: 'string', required: true, example: 'uniswap-v3-eth-usdc' }, chain: { type: 'string', required: true, example: 'ethereum' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', pool: 'string', chain: 'string', liquidity_usd: 'number' },
      },
      {
        intent: 'THREAT_INTELLIGENCE_INDICATOR',
        intents: ['THREAT_INTELLIGENCE_INDICATOR'],
        path: '/api/v1/miner/threat-intel',
        external_path: '/api/v1/miner/threat-intel',
        method: 'POST',
        description: 'THREAT_INTELLIGENCE_INDICATOR. Real-time threat intelligence indicator oracle.',
        requestParameters: { indicator: { type: 'string', required: true, example: '185.220.101.5' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', indicator: 'string', malicious: 'boolean' },
      },
      {
        intent: 'CURRENCY_EXCHANGE_CONVERT',
        intents: ['CURRENCY_EXCHANGE_CONVERT'],
        path: '/api/v1/miner/currency-exchange',
        external_path: '/api/v1/miner/currency-exchange',
        method: 'POST',
        description: 'CURRENCY_EXCHANGE_CONVERT. Global foreign exchange conversion oracle backed by ECB reference rates.',
        requestParameters: { from_currency: { type: 'string', required: true, example: 'USD' }, to_currency: { type: 'string', required: true, example: 'EUR' }, amount: { type: 'number', required: true, example: 100 } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', from_currency: 'string', to_currency: 'string', amount: 'number', converted_amount: 'number', rate: 'number' },
      },
      {
        intent: 'CVE_LOOKUP_CVSS',
        intents: ['CVE_LOOKUP_CVSS'],
        path: '/api/v1/miner/cve-lookup',
        external_path: '/api/v1/miner/cve-lookup',
        method: 'POST',
        description: 'CVE_LOOKUP_CVSS. Cybersecurity vulnerability intelligence oracle reporting CVSS scores and severity.',
        requestParameters: { cve_id: { type: 'string', required: true, example: 'CVE-2024-3094' } },
        responseSchema: { status: 'string', miner_id: 'number', intent: 'string', cve_id: 'string', cvss_score: 'number', severity: 'string' },
      },
    ],
    onchain: {
      feeRecipient: feeRecipient || (config.x402.walletPrivateKey ? new ethers.Wallet(config.x402.walletPrivateKey.startsWith('0x') ? config.x402.walletPrivateKey : `0x${config.x402.walletPrivateKey}`).address : '0x0000000000000000000000000000000000000000'),
      chainIdentifier: config.telegraph.network,
    },
    input_schema: {
      type: 'object',
      properties: {
        asset: { type: 'string', description: 'Cryptocurrency ticker or symbol (e.g. BTC, ETH, SOL).' },
        symbol: { type: 'string', description: 'Trading symbol or market pair alias (e.g. BTCUSDT, ETH-USD).' },
        protocol: { type: 'string', description: 'DeFi protocol slug or name (e.g. aave, uniswap, lido).' },
        chain: { type: 'string', description: 'Blockchain network name for chain TVL (e.g. ethereum, base, arbitrum).' },
        query: { type: 'string', description: 'Search query or natural-language intelligence question.' },
        question: { type: 'string', description: 'Verbatim natural-language question from Telegraph evaluators.' },
      },
      required: [],
    },
    output_schema: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'Status of the response (success, unavailable, error).' },
        miner_id: { type: 'integer', description: 'Registered Telegraph miner identifier (501).' },
        intent: { type: 'string', description: 'Canonical intent evaluated (CRYPTO_PRICE_USD, TVL_LOOKUP_GENERAL, WEB_SEARCH_GENERAL, FRAUD_RISK_GENERAL, CRYPTO_YIELD_RATE_GENERAL, TRANSACTION_RISK_GENERAL, SANCTIONS_SCREENING_MATCH_GENERAL, GAS_PRICE_GENERAL, WALLET_BALANCE_CHECK_GENERAL, TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL, TOKEN_HOLDER_COUNT_GENERAL, ONCHAIN_TX_LOOKUP_GENERAL, FINANCIAL_DATA_GENERAL, FRAUD_DETECTION_GENERAL, LIQUIDITY_DEPTH_VERIFY_GENERAL, THREAT_INTELLIGENCE_INDICATOR, CURRENCY_EXCHANGE_CONVERT, CVE_LOOKUP_CVSS).' },
        answer: { type: 'string', description: 'Human-readable authoritative answer string.' },
        summary: { type: 'string', description: 'Concise evaluation summary.' },
        brief: { type: 'string', description: 'Concise factual answer (<=80 chars).' },
        confidence: { type: 'number', description: 'Calibrated confidence score between 0.0 and 1.0.' },
        confidence_score: { type: 'number', description: 'Backward-compatible confidence score field.' },
        price: { type: ['number', 'null'], description: 'Spot price in USD for crypto price queries.' },
        price_usd: { type: ['number', 'null'], description: 'Spot price in USD for CRYPTO_PRICE_USD queries.' },
        tvl_usd: { type: ['number', 'null'], description: 'Total value locked in USD for TVL queries.' },
        results: { type: 'array', description: 'Web search intelligence results.' },
        verdict: { type: 'string', description: 'Fraud risk verdict assessment.' },
        risk_level: { type: 'string', description: 'Normalized risk tier (LOW, MEDIUM, HIGH, CRITICAL).' },
        risk_score: { type: ['number', 'null'], description: 'Risk assessment score (0-1 fraction or 0-100).' },
        signals: { type: 'array', description: 'Observed risk signals and heuristics.' },
        matched: { type: 'boolean', description: 'Sanctions screening match boolean.' },
        matches: { type: 'array', description: 'Matched sanctions entities.' },
        lists: { type: 'array', description: 'Screened sanctions lists (OFAC, EU, UK).' },
        match_score: { type: 'number', description: 'Sanctions match confidence score (0.0 - 1.0).' },
        pool: { type: 'string', description: 'DeFi yield pool identifier.' },
        venue: { type: 'string', description: 'DeFi yield venue or protocol.' },
        supply_apy: { type: ['number', 'null'], description: 'Annual percentage yield in basis points (1% = 100 bps).' },
        apy: { type: ['number', 'null'], description: 'Annual percentage yield.' },
        apy_bps: { type: ['integer', 'null'], description: 'APY in basis points.' },
        gas_price_gwei: { type: 'number', description: 'Gas price in Gwei.' },
        transfer_fee_usd: { type: 'number', description: 'Estimated standard transfer fee in USD.' },
        balance: { type: 'number', description: 'Wallet balance in token units.' },
        total_supply: { type: 'number', description: 'Token total supply.' },
        holders_count: { type: 'integer', description: 'Number of token holders.' },
        market_cap_usd: { type: 'number', description: 'Market capitalization in USD.' },
        volume_24h_usd: { type: 'number', description: '24-hour trading volume in USD.' },
        liquidity_usd: { type: ['number', 'null'], description: 'Total liquidity depth in USD.' },
        malicious: { type: ['boolean', 'null'], description: 'Whether indicator is confirmed malicious in threat feeds.' },
        converted_amount: { type: ['number', 'null'], description: 'Converted fiat currency amount.' },
        rate: { type: ['number', 'null'], description: 'Applied currency exchange conversion rate.' },
        cvss_score: { type: ['number', 'null'], description: 'CVSS base vulnerability score (0.0 to 10.0).' },
        severity: { type: ['string', 'null'], description: 'Vulnerability severity rating.' },
        source: { type: 'string', description: 'Authoritative data source provider.' },
        timestamp: { type: 'string', description: 'ISO 8601 timestamp of response generation.' },
      },
      required: ['status', 'answer', 'confidence_score'],
    },
    semantics: {
      signal_mapping: {
        confidence_field: 'confidence_score',
        label_field: 'answer',
        reason_field: 'answer',
      },
      supported_intents: [
        'CRYPTO_PRICE_USD',
        'TVL_LOOKUP_GENERAL',
        'WEB_SEARCH_GENERAL',
        'FRAUD_RISK_GENERAL',
        'CRYPTO_YIELD_RATE_GENERAL',
        'TRANSACTION_RISK_GENERAL',
        'SANCTIONS_SCREENING_MATCH_GENERAL',
        'GAS_PRICE_GENERAL',
        'WALLET_BALANCE_CHECK_GENERAL',
        'TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL',
        'TOKEN_HOLDER_COUNT_GENERAL',
        'ONCHAIN_TX_LOOKUP_GENERAL',
        'FINANCIAL_DATA_GENERAL',
        'FRAUD_DETECTION_GENERAL',
        'LIQUIDITY_DEPTH_VERIFY_GENERAL',
        'THREAT_INTELLIGENCE_INDICATOR',
        'CURRENCY_EXCHANGE_CONVERT',
        'CVE_LOOKUP_CVSS',
      ],
    },
  };
}

export function serializeToYaml(spec: TelegraphMinerSpec): string { return yaml.dump(spec, { indent: 2, lineWidth: -1 }); }

export function parseAndValidateYaml(rawYaml: string): { valid: boolean; spec?: TelegraphMinerSpec; errors: string[]; hashes?: { sha256: string; keccak256: string; bytes32Hash: string; ipfsCidPlaceholder: string } } {
  const errors: string[] = []; let parsed: any;
  try { parsed = yaml.load(rawYaml); } catch (err: any) { return { valid: false, errors: [`YAML Syntax Error: ${err.message}`] }; }
  if (!parsed || typeof parsed !== 'object') return { valid: false, errors: ['Parsed YAML must be an object'] };
  if (parsed.kind !== 'miner') errors.push("Missing or invalid 'kind' field (must be 'miner')");

  const name = parsed.metadata?.name || parsed.name;
  if (!name) errors.push("Missing 'metadata.name' or 'name'");

  const slug = parsed.metadata?.slug || parsed.slug;
  if (!slug) errors.push("Missing 'metadata.slug' or 'slug'");

  const intents = parsed.intents || parsed.semantics?.supported_intents;
  if (!Array.isArray(intents) || intents.length === 0) {
    errors.push("Field 'intents' or 'semantics.supported_intents' must be a non-empty list of strings");
  }

  const baseUrl = parsed.network?.baseUrl || parsed.base_url;
  if (!baseUrl) errors.push("Missing 'network.baseUrl' or 'base_url'");

  const normalizedStr = typeof parsed === 'object' ? JSON.stringify(parsed, Object.keys(parsed).sort()) : rawYaml;
  const utf8Bytes = ethers.toUtf8Bytes(normalizedStr); const sha256Hash = ethers.sha256(utf8Bytes); const keccak256Hash = ethers.keccak256(utf8Bytes);
  const ipfsCidPlaceholder = `bafkrei${sha256Hash.slice(2, 48)}`;
  return { valid: errors.length === 0, spec: parsed as TelegraphMinerSpec, errors, hashes: { sha256: sha256Hash, keccak256: keccak256Hash, bytes32Hash: keccak256Hash, ipfsCidPlaceholder } };
}
