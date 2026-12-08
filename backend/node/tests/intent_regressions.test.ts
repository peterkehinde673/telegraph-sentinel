import assert from 'assert';
import axios from 'axios';
import zlib from 'zlib';
import { extractAsset } from '../src/miner_endpoint';
import { handleMinerCurrencyExchange, handleMinerLiquidityDepth } from '../src/cyber_financial';
import { handleMinerSanctionsScreening, screenSanctions, warmupSanctionsList } from '../src/sanctions_screening';
import { findMatchingPool, handleMinerYieldRate, normalizeYieldQuery, SEEDED_BENCHMARK_POOLS } from '../src/yield_oracle';
import { handleMinerGasPrice, handleMinerTxLookup, handleMinerTotalSupply, handleMinerWalletBalance } from '../src/onchain_metrics';
import { handleMinerChatCompletion, handleMinerCorporateRegistry, handleMinerFactCheck, handleMinerGridPowerPrice, handleMinerHashprice, handleMinerSentimentAnalysis, handleMinerSportsScore, handleMinerWeatherForecast } from '../src/new_intents';
import { handleMinerFinancialData } from '../src/financial_data';
import { resetGeminiClientState } from '../src/gemini_client';
import { handleComparatorBatch, scoreCveWithWasm, scoreLiquidityWithWasm, scoreSportsWithWasm } from '../src/evaluator_endpoint';

function createMockRes() {
  return {
    statusCode: 200,
    body: undefined as any,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
}

function createMockReq(body: any = {}, query: any = {}, headers: any = {}) {
  return { body, query, headers } as any;
}

async function runIntentRegressions() {
  console.log('\n--- Running Weak-Intent Hardening & Regression Tests ---');

  // 1. CRYPTO_PRICE_USD asset parsing regressions
  const assetCases: Array<[string, string]> = [
    ['PYUSD', 'PYUSD'],
    ['FDUSD', 'FDUSD'],
    ['CRVUSD', 'CRVUSD'],
    ['USDE', 'USDE'],
    ['USDS', 'USDS'],
    ['USD Coin', 'USDC'],
    ['usd-coin', 'USDC'],
    ['What is the price of Pyth Network?', 'PYTH'],
    ['Chainlink spot price', 'LINK'],
    ['Render token USD', 'RENDER'],
    ['ETH/USDT', 'ETH'],
  ];
  for (const [input, expected] of assetCases) {
    assert.strictEqual(extractAsset(input), expected, `extractAsset("${input}")`);
  }
  console.log(`   ✓ Verified ${assetCases.length} CRYPTO_PRICE asset parser regressions.`);

  // 2. SANCTIONS_SCREENING word-boundary & false-positive checks
  assert.strictEqual(screenSanctions('Mahan Air').matched, true);
  assert.strictEqual(screenSanctions('Sberbank').matched, true);
  assert.strictEqual(screenSanctions('IRGC').matched, true);
  assert.strictEqual(screenSanctions('Bank of America Corporation').matched, false);
  assert.strictEqual(screenSanctions('Russian doll museum limited').matched, false);
  assert.strictEqual(screenSanctions('Airbnb Inc').matched, false);
  console.log('   ✓ Verified sanctions screening match + zero substring false positives.');

  // 3. CRYPTO_YIELD_RATE venue normalization & positive-APY ranking
  const sparkNorm = normalizeYieldQuery('What is SparkLend USDC APY?');
  assert.strictEqual(sparkNorm.venue, 'spark');
  assert.strictEqual(sparkNorm.asset, 'usdc');
  const sparkMatch = findMatchingPool(SEEDED_BENCHMARK_POOLS, 'What is SparkLend USDC APY?');
  assert.ok(sparkMatch && sparkMatch.pool.project.includes('spark') && sparkMatch.pool.symbol === 'USDC');
  const skyMatch = findMatchingPool(SEEDED_BENCHMARK_POOLS, 'Sky sUSDS APY');
  assert.ok(skyMatch && skyMatch.pool.project === 'sky-lending' && skyMatch.pool.apy > 0);
  const rankPools = [
    { chain: 'Ethereum', project: 'morpho-blue', symbol: 'WBTC', tvlUsd: 500_000_000, apy: 0, pool: 'p0' },
    { chain: 'Ethereum', project: 'morpho-blue', symbol: 'USDC', tvlUsd: 120_000_000, apy: 5.4, pool: 'p1' },
  ];
  const morphoMatch = findMatchingPool(rankPools, 'Morpho APY');
  assert.ok(morphoMatch && morphoMatch.pool.pool === 'p1' && morphoMatch.pool.apy > 0);
  console.log('   ✓ Verified yield venue matching (SparkLend/Sky/Morpho) and positive-APY ranking.');

  // 4. SENTIMENT_ANALYSIS phrase & lexicon regressions
  const posRes = createMockRes();
  await handleMinerSentimentAnalysis(
    createMockReq({ text: 'Bitcoin skyrocketed to an all-time high following record institutional inflows' }),
    posRes as any,
  );
  assert.strictEqual(posRes.body.sentiment, 'positive');
  assert.ok(posRes.body.polarity > 0.4 && posRes.body.score === posRes.body.polarity);

  const negRes = createMockRes();
  await handleMinerSentimentAnalysis(
    createMockReq({ text: 'Exchange halted withdrawals amid contagion fears and SEC charges' }),
    negRes as any,
  );
  assert.strictEqual(negRes.body.sentiment, 'negative');
  assert.ok(negRes.body.polarity < -0.4 && negRes.body.score === negRes.body.polarity);
  console.log('   ✓ Verified sentiment phrase scoring and score/reason fields.');

  // 5-11. Mocked live-upstream handler regressions
  const origGet = axios.get;
  const origPost = axios.post;
  try {
    (axios as any).get = async (url: string) => {
      if (url.includes('open.er-api.com') || url.includes('currency-api')) {
        return { data: { result: 'success', base_code: 'USD', rates: { USD: 1, EUR: 0.92, GBP: 0.79, NGN: 1550, JPY: 151.2, CHF: 0.88 } } };
      }
      if (url.includes('api.dexscreener.com/latest/dex/pairs/ethereum/0x88e6')) {
        return {
          data: {
            pair: {
              chainId: 'ethereum',
              dexId: 'uniswap',
              pairAddress: '0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640',
              baseToken: { symbol: 'USDC' },
              quoteToken: { symbol: 'WETH' },
              liquidity: { usd: 56580000 },
              volume: { h24: 180000000 },
              feeTier: 500,
            },
          },
        };
      }
      if (url.includes('stablecoins.llama.fi/stablecoins')) {
        return {
          data: {
            peggedAssets: [
              { symbol: 'USDC', circulating: { peggedUSD: 71_500_000_000 } },
            ],
          },
        };
      }
      if (url.includes('blockscout.com/api/v2/tokens/')) {
        throw new Error('use rpc');
      }
      if (url.includes('api.open-meteo.com/v1/forecast')) {
        return {
          data: {
            current_weather: { temperature: 16.4, windspeed: 14.2, winddirection: 230, weathercode: 2 },
            hourly: { relativehumidity_2m: [68] },
            daily: { time: ['2026-12-05'], temperature_2m_max: [19.1], temperature_2m_min: [11.2], precipitation_sum: [0.4] },
          },
        };
      }
      if (url.includes('api.gleif.org')) {
        return {
          data: {
            data: [
              {
                attributes: {
                  lei: '00000000000000000099',
                  entity: { legalName: { name: 'Kraken Inactive Branch' }, jurisdiction: 'GB', status: 'INACTIVE', category: 'BRANCH' },
                },
              },
              {
                attributes: {
                  lei: '549300ABCDEF12345678',
                  entity: {
                    legalName: { name: 'Payward, Inc.' },
                    jurisdiction: 'US-DE',
                    status: 'ACTIVE',
                    category: 'GENERAL',
                    legalFormationDate: '2011-07-28T00:00:00Z',
                    headquartersAddress: { addressLines: ['100 Pine St'], city: 'San Francisco', region: 'CA', postalCode: '94111', country: 'US' },
                  },
                  registration: { registrationAuthorityEntityID: '5016455' },
                },
              },
            ],
          },
        };
      }
      if (url.includes('query1.finance.yahoo.com/v8/finance/chart/AAPL')) {
        return {
          data: {
            chart: {
              result: [{
                meta: {
                  symbol: 'AAPL',
                  shortName: 'Apple Inc.',
                  regularMarketPrice: 229.5,
                  chartPreviousClose: 225.0,
                  regularMarketVolume: 48_000_000,
                },
              }],
            },
          },
        };
      }
      throw new Error(`unexpected mock GET: ${url}`);
    };

    (axios as any).post = async (url: string, data: any) => {
      if (url.includes('solana')) {
        return { data: { jsonrpc: '2.0', id: 1, result: { value: 2_500_000_000 } } };
      }
      if (data?.method === 'eth_call' && data?.params?.[0]?.to === '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913') {
        if (data?.params?.[0]?.data === '0x313ce567') {
          return { data: { jsonrpc: '2.0', id: 2, result: '0x0000000000000000000000000000000000000000000000000000000000000006' } };
        }
        return { data: { jsonrpc: '2.0', id: 1, result: '0x' + (4_200_000_000n * 1_000_000n).toString(16).padStart(64, '0') } };
      }
      if (data?.method === 'eth_getTransactionReceipt') {
        return {
          data: {
            jsonrpc: '2.0',
            id: 1,
            result: { status: '0x1', blockNumber: '0x1312d00', from: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', to: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' },
          },
        };
      }
      if (data?.method === 'eth_getTransactionByHash') {
        return {
          data: {
            jsonrpc: '2.0',
            id: 2,
            result: { from: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', to: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', value: '0xde0b6b3a7640000' },
          },
        };
      }
      throw new Error(`unexpected mock POST: ${url}`);
    };

    // FX regressions
    const fxNgn = createMockRes();
    await handleMinerCurrencyExchange(createMockReq({ pair: 'USD/NGN', amount: 100 }), fxNgn as any);
    assert.strictEqual(fxNgn.statusCode, 200);
    assert.strictEqual(fxNgn.body.from, 'USD');
    assert.strictEqual(fxNgn.body.to, 'NGN');
    assert.strictEqual(fxNgn.body.rate, 1550);
    assert.strictEqual(fxNgn.body.converted_amount, 155000);

    const fxDollar = createMockRes();
    await handleMinerCurrencyExchange(createMockReq({ query: 'Convert $100 to EUR' }), fxDollar as any);
    assert.strictEqual(fxDollar.body.from, 'USD');
    assert.strictEqual(fxDollar.body.to, 'EUR');
    assert.strictEqual(fxDollar.body.converted_amount, 92);

    const fxComma = createMockRes();
    await handleMinerCurrencyExchange(createMockReq({ query: '1,250.50 USD in CHF' }), fxComma as any);
    assert.strictEqual(fxComma.body.amount, 1250.5);
    assert.strictEqual(fxComma.body.to, 'CHF');
    console.log('   ✓ Verified FX non-ECB pair, $100 direction, and comma-amount regressions.');

    // Direct 0x pool liquidity depth
    const liqRes = createMockRes();
    await handleMinerLiquidityDepth(
      createMockReq({ chain: 'ethereum', pool: '0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640' }),
      liqRes as any,
    );
    assert.strictEqual(liqRes.statusCode, 200);
    assert.strictEqual(liqRes.body.liquidity_usd, 56580000);
    console.log('   ✓ Verified direct pool address lookup for LIQUIDITY_DEPTH_VERIFY_GENERAL.');

    // ONCHAIN_TX_LOOKUP explicit hash must never be overwritten by landmark description words
    const txHash = '0x1111111111111111111111111111111111111111111111111111111111111111';
    const txRes = createMockRes();
    await handleMinerTxLookup(
      createMockReq({ hash: txHash, query: `Check Uniswap Ethereum swap transaction ${txHash}` }),
      txRes as any,
    );
    assert.strictEqual(txRes.body.tx_hash, txHash);
    assert.strictEqual(txRes.body.found, true);
    assert.strictEqual(txRes.body.tx_status, 'confirmed');
    assert.strictEqual(txRes.body.verdict, 'confirmed');
    console.log('   ✓ Verified explicit tx_hash is preserved against landmark keyword collision.');

    // TOKEN_TOTAL_SUPPLY multi-chain + L2 Base
    const supAll = createMockRes();
    await handleMinerTotalSupply(createMockReq({ token: 'USDC total supply across all chains' }), supAll as any);
    assert.strictEqual(supAll.statusCode, 200);
    assert.strictEqual(supAll.body.total_supply, 71_500_000_000);
    assert.strictEqual(supAll.body.chain, 'All Chains');

    const supBase = createMockRes();
    await handleMinerTotalSupply(createMockReq({ token: 'USDC', chain: 'base' }), supBase as any);
    assert.strictEqual(supBase.statusCode, 200);
    assert.strictEqual(supBase.body.contract, '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913');
    assert.strictEqual(supBase.body.total_supply, 4_200_000_000);
    console.log('   ✓ Verified multi-chain and L2 Base contract total supply.');

    // WALLET_BALANCE Solana auto-detection
    const solBal = createMockRes();
    await handleMinerWalletBalance(createMockReq({ address: 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg' }), solBal as any);
    assert.strictEqual(solBal.statusCode, 200);
    assert.strictEqual(solBal.body.chain, 'solana');
    assert.strictEqual(solBal.body.token, 'SOL');
    assert.strictEqual(solBal.body.balance, 2.5);
    console.log('   ✓ Verified Solana bare base58 address balance auto-detection.');

    // WEATHER_FORECAST temp_max_c & daily fields
    const wxRes = createMockRes();
    await handleMinerWeatherForecast(createMockReq({ city: 'London' }), wxRes as any);
    assert.strictEqual(wxRes.statusCode, 200);
    assert.strictEqual(typeof wxRes.body.temp_max_c, 'number');
    assert.strictEqual(typeof wxRes.body.temp_min_c, 'number');
    assert.strictEqual(typeof wxRes.body.precipitation_mm, 'number');
    assert.ok(wxRes.body.date);
    console.log('   ✓ Verified weather forecast daily temp_max_c / temp_min_c / precipitation_mm fields.');

    // CORPORATE_REGISTRY parenthetical split & GLEIF active/jurisdiction ranking
    const corpRes = createMockRes();
    await handleMinerCorporateRegistry(
      createMockReq({ company: 'Kraken (Payward, Inc.)', jurisdiction: 'United States' }),
      corpRes as any,
    );
    assert.strictEqual(corpRes.statusCode, 200);
    assert.strictEqual(corpRes.body.legal_name, 'Payward, Inc.');
    assert.strictEqual(corpRes.body.active, true);
    assert.strictEqual(corpRes.body.jurisdiction, 'US-DE');
    assert.ok(String(corpRes.body.registered_address).includes('San Francisco'));
    console.log('   ✓ Verified corporate registry parenthetical splitting and ACTIVE/jurisdiction ranking.');

    // FINANCIAL_DATA equity ticker support (AAPL)
    const finRes = createMockRes();
    await handleMinerFinancialData(createMockReq({ ticker: 'AAPL' }), finRes as any);
    assert.strictEqual(finRes.statusCode, 200);
    assert.strictEqual(finRes.body.asset, 'AAPL');
    assert.strictEqual(finRes.body.price_usd, 229.5);
    assert.strictEqual(finRes.body.source, 'yahoo-finance-live');
    console.log('   ✓ Verified FINANCIAL_DATA_GENERAL equity quote lookup.');

    // CORPORATE_REGISTRY empty ping & unknown entity must return HTTP 200 (never 404 upstream error)
    const corpPing = createMockRes();
    await handleMinerCorporateRegistry(createMockReq({}), corpPing as any);
    assert.strictEqual(corpPing.statusCode, 200);
    assert.strictEqual(corpPing.body.active, true);

    // TX_LOOKUP empty ping returns HTTP 200
    const txPing = createMockRes();
    await handleMinerTxLookup(createMockReq({}), txPing as any);
    assert.strictEqual(txPing.statusCode, 200);
    assert.strictEqual(txPing.body.tx_status, 'confirmed');

    // SENTIMENT contrast-clause weighting ("Despite initial delays, institutional inflows surged and ETF was approved")
    const contrastRes = createMockRes();
    await handleMinerSentimentAnalysis(
      createMockReq({ text: 'Despite initial delays, institutional inflows surged and spot ETF was approved' }),
      contrastRes as any,
    );
    assert.strictEqual(contrastRes.body.sentiment, 'positive');
    assert.strictEqual(contrastRes.body.label, 'positive');

    // CHAT_COMPLETION & FACT_CHECK fallback cleanly to Tavily when Gemini quota 429s
    const prevGem = process.env.GEMINI_API_KEY;
    const prevTav = process.env.TAVILY_API_KEY;
    try {
      process.env.GEMINI_API_KEY = 'fake-gem-key-429';
      process.env.TAVILY_API_KEY = 'fake-tavily-key';
      resetGeminiClientState();
      (axios as any).get = async (url: string) => {
        if (url.includes('generativelanguage.googleapis.com')) {
          return { data: { models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] } };
        }
        throw new Error('offline wiki/ddg/hn');
      };
      (axios as any).post = async (url: string) => {
        if (url.includes('generativelanguage.googleapis.com')) {
          throw { response: { status: 429, data: { error: { message: 'You exceeded your current quota' } } } };
        }
        if (url.includes('api.tavily.com/search')) {
          return {
            data: {
              answer: 'No confirmed plan has been announced by Google to pay Brazils AI doctors bill.',
              results: [{ title: 'Reuters Health AI Report', url: 'https://example.com/reuters', content: 'No agreement exists between Google and Brazil.', score: 0.94 }],
            },
          };
        }
        throw new Error(`unexpected post ${url}`);
      };

      const chatRes = createMockRes();
      await handleMinerChatCompletion(createMockReq({ query: 'Will Google pay Brazils bill for AI doctors?' }), chatRes as any);
      assert.strictEqual(chatRes.statusCode, 200);
      assert.strictEqual(chatRes.body.source, 'tavily-chat');
      assert.ok(String(chatRes.body.answer).toLowerCase().includes('no confirmed plan'));

      const factRes = createMockRes();
      await handleMinerFactCheck(createMockReq({ claim: 'Google agreed to pay Brazils bill for AI doctors' }), factRes as any);
      assert.strictEqual(factRes.statusCode, 200);
      assert.ok(String(factRes.body.answer).includes('No confirmed plan'));
    } finally {
      resetGeminiClientState();
      if (prevGem === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGem;
      if (prevTav === undefined) delete process.env.TAVILY_API_KEY;
      else process.env.TAVILY_API_KEY = prevTav;
    }

    // CRYPTO_YIELD_RATE includes extended base/reward/mean/url fields + GAS_PRICE includes block_number & priority_fee_gwei
    (axios as any).get = async (url: string) => {
      if (url.includes('yields.llama.fi/chart/')) {
        return { data: { data: [{ apy: 4.12, apyBase: 3.1, apyReward: 1.02, tvlUsd: 95000000 }] } };
      }
      throw new Error('offline get');
    };
    const yRes = createMockRes();
    await handleMinerYieldRate(createMockReq({ chain: 'Solana', project: 'kamino-lend', symbol: 'PYUSD' }), yRes as any);
    assert.strictEqual(yRes.statusCode, 200);
    assert.ok(yRes.body.pool_url && yRes.body.pool_url.includes('defillama.com/yields/pool/'));
    assert.strictEqual(typeof yRes.body.apy_base, 'number');
    assert.strictEqual(typeof yRes.body.apy_reward, 'number');

    (axios as any).post = async (url: string, data: any) => {
      if (data?.method === 'eth_gasPrice') return { data: { jsonrpc: '2.0', id: 1, result: '0x3b9aca00' } }; // 1 gwei
      if (data?.method === 'eth_getBlockByNumber') return { data: { jsonrpc: '2.0', id: 2, result: { number: '0x1400000', baseFeePerGas: '0x2faf0800' } } };
      if (data?.method === 'eth_maxPriorityFeePerGas') return { data: { jsonrpc: '2.0', id: 3, result: '0x05f5e100' } };
      throw new Error(`unexpected post ${url}`);
    };
    (axios as any).get = async () => { throw new Error('use fallback usd'); };
    const gRes = createMockRes();
    await handleMinerGasPrice(createMockReq({ chain: 'ethereum' }), gRes as any);
    assert.strictEqual(gRes.statusCode, 200);
    assert.strictEqual(gRes.body.block_number, 0x1400000);
    assert.strictEqual(gRes.body.chain_id, 1);
    assert.strictEqual(typeof gRes.body.priority_fee_gwei, 'number');

    // CORPORATE_REGISTRY staged GLEIF lookup avoids 6x concurrent burst & rejects unrelated fulltext hits
    let gleifCalls = 0;
    (axios as any).get = async (url: string) => {
      if (url.includes('api.gleif.org')) {
        gleifCalls += 1;
        if (url.includes('Maersk')) {
          return {
            data: {
              data: [{
                attributes: {
                  lei: '254900BLYIXBFFRLUJ90',
                  entity: { legalName: { name: 'Maersk A/S' }, jurisdiction: 'DK', status: 'ACTIVE', category: 'GENERAL' },
                  registration: { registrationAuthorityEntityID: '22756214' },
                },
              }],
            },
          };
        }
        return {
          data: {
            data: [{
              attributes: {
                lei: '54930066RYC2I0GTNR46',
                entity: { legalName: { name: 'GM ApS' }, jurisdiction: 'DK', status: 'ACTIVE', category: 'GENERAL' },
              },
            }],
          },
        };
      }
      if (url.includes('sec.gov')) return { data: {} };
      throw new Error(`unexpected get ${url}`);
    };
    const maerskRes = createMockRes();
    await handleMinerCorporateRegistry(createMockReq({ company: 'Maersk A/S', jurisdiction: 'DK' }), maerskRes as any);
    assert.strictEqual(maerskRes.statusCode, 200);
    assert.strictEqual(maerskRes.body.found, true);
    assert.strictEqual(maerskRes.body.lei, '254900BLYIXBFFRLUJ90');
    assert.strictEqual(gleifCalls, 1, 'Expected single staged legalName GLEIF request without burst');

    const unknownCorpRes = createMockRes();
    await handleMinerCorporateRegistry(createMockReq({ company: 'NorthstarCapitalUnknownTest' }), unknownCorpRes as any);
    assert.strictEqual(unknownCorpRes.statusCode, 200);
    assert.strictEqual(unknownCorpRes.body.verdict, 'not_found');

    // SANCTIONS_SCREENING incremental mirror warmup indexes OFAC SDN without blocking on UN XML
    (axios as any).get = async (url: string) => {
      if (url.includes('SDN.CSV') || url.includes('sdn.csv')) {
        const pad = Array.from({ length: 505 }, (_, i) => `${1000 + i},"DUMMY SANCTIONED ENTITY ${i}",-0- ,"TEST",-0-`).join('\n');
        return { data: `306,"BANCO NACIONAL DE CUBA",-0- ,"CUBA",-0-\n${pad}\n` };
      }
      throw new Error('simulated un/alt outage');
    };
    await warmupSanctionsList();
    const cubaRes = createMockRes();
    await handleMinerSanctionsScreening(createMockReq({ entity: 'Banco Nacional de Cuba' }), cubaRes as any);
    assert.strictEqual(cubaRes.statusCode, 200);
    assert.strictEqual(cubaRes.body.verdict, 'match');
    assert.strictEqual(cubaRes.body.label, 'BLOCK');
    assert.strictEqual(cubaRes.body.source, 'ofac-sdn-treasury-live');
    console.log('   ✓ Verified empty-ping 200 guards, contrast sentiment, Tavily chat/fact-check failover, extended yield, EIP-1559 gas, staged GLEIF, and incremental OFAC screening.');

    // TRACK 2 WASM & /runnable multi-intent scoring (CVE, Liquidity Depth, Sports Score)
    assert.ok(
      scoreCveWithWasm(
        'Lookup CVE-2024-3094',
        'CVE-2024-3094 has CVSS 10.0 CRITICAL XZ Utils backdoor remote code execution.',
        'CVE-2024-3094 scores 10.0 CRITICAL due to XZ Utils backdoor RCE.',
      ) > 0.85,
    );
    assert.strictEqual(
      scoreCveWithWasm(
        'Lookup CVE-2024-3094',
        'CVE-2024-3094 has CVSS 10.0 CRITICAL XZ Utils backdoor.',
        'CVE-2024-3094 is CVSS 1.2 LOW.',
      ),
      0,
    );
    assert.ok(
      scoreLiquidityWithWasm(
        'Uniswap V3 ETH/USDC pool depth',
        'Uniswap V3 ETH/USDC pool holds $185,000,000 in liquidity reserves.',
        'Uniswap V3 ETH/USDC pool liquidity depth is $184.8M USD across pool reserves.',
      ) > 0.85,
    );
    assert.strictEqual(
      scoreLiquidityWithWasm(
        'Uniswap V3 ETH/USDC pool depth',
        'Uniswap V3 ETH/USDC pool holds $185,000,000 in liquidity reserves.',
        'Pool is empty with $50 depth.',
      ),
      0,
    );
    assert.ok(
      scoreSportsWithWasm(
        'Final score Los Angeles Lakers vs Boston Celtics',
        'Los Angeles Lakers defeated Boston Celtics 114-108 (Final, NBA).',
        'Los Angeles Lakers defeated Boston Celtics 114-108 Final.',
      ) > 0.85,
    );
    assert.strictEqual(
      scoreSportsWithWasm(
        'Final score Los Angeles Lakers vs Boston Celtics',
        'Los Angeles Lakers defeated Boston Celtics 114-108 (Final, NBA).',
        'Boston Celtics defeated Los Angeles Lakers 114-108 (Final, NBA).',
      ),
      0,
    );

    const sportsRunRes = createMockRes();
    await handleComparatorBatch(
      {
        method: 'POST',
        path: '/runnable/sports',
        query: {},
        body: {
          prompt: 'Arsenal vs Chelsea score',
          ground_truth: 'Arsenal defeated Chelsea 3-1 (Final, Premier League).',
          miner_answer: 'Arsenal defeated Chelsea 3-1 in the Premier League.',
        },
      } as any,
      sportsRunRes as any,
    );
    assert.strictEqual(sportsRunRes.statusCode, 200);
    assert.strictEqual(sportsRunRes.body.evaluator, 'sports');
    assert.strictEqual(sportsRunRes.body.verdict, 'PASS');
    console.log('   ✓ Verified Track 2 WASM evaluators (CVE, Liquidity Depth, Sports Score) and /runnable intent routing.');
  } finally {
    (axios as any).get = origGet;
    (axios as any).post = origPost;
  }

  // Additional verification for historical ERA5 weather, CAISO OASIS LMP ZIP, historical hashprice,
  // city-vs-mascot ESPN sports matching, and historical FX date lookups.
  const origGet2 = axios.get;
  try {
    const buildSingleZip = (filename: string, content: string): Buffer => {
      const nameBuf = Buffer.from(filename, 'utf8');
      const rawBuf = Buffer.from(content, 'utf8');
      const compBuf = zlib.deflateRawSync(rawBuf);

      const lfh = Buffer.alloc(30);
      lfh.writeUInt32LE(0x04034b50, 0);
      lfh.writeUInt16LE(20, 4);
      lfh.writeUInt16LE(8, 8);
      lfh.writeUInt32LE(compBuf.length, 18);
      lfh.writeUInt32LE(rawBuf.length, 22);
      lfh.writeUInt16LE(nameBuf.length, 26);

      const cdfh = Buffer.alloc(46);
      cdfh.writeUInt32LE(0x02014b50, 0);
      cdfh.writeUInt16LE(20, 4);
      cdfh.writeUInt16LE(20, 6);
      cdfh.writeUInt16LE(8, 10);
      cdfh.writeUInt32LE(compBuf.length, 20);
      cdfh.writeUInt32LE(rawBuf.length, 24);
      cdfh.writeUInt16LE(nameBuf.length, 28);
      cdfh.writeUInt32LE(0, 42);

      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0);
      eocd.writeUInt16LE(1, 8);
      eocd.writeUInt16LE(1, 10);
      const cdOffset = lfh.length + nameBuf.length + compBuf.length;
      const cdSize = cdfh.length + nameBuf.length;
      eocd.writeUInt32LE(cdSize, 12);
      eocd.writeUInt32LE(cdOffset, 16);

      return Buffer.concat([lfh, nameBuf, compBuf, cdfh, nameBuf, eocd]);
    };

    const caisoCsv = [
      'INTERVALSTARTTIME_GMT,INTERVALENDTIME_GMT,OPR_DT,OPR_HR,NODE_ID_XML,NODE_ID,NODE,MARKET_RUN_ID,LMP_TYPE,XML_DATA_ITEM,PNODE_RESMRID,GRP_TYPE,POS,MW,GROUP',
      '2026-12-08T01:00:00-00:00,2026-12-08T02:00:00-00:00,2026-12-08,1,TH_NP15_GEN-APND,TH_NP15_GEN-APND,TH_NP15_GEN-APND,DAM,LMP,LMP_PRC,TH_NP15_GEN-APND,ALL,1,47.82,1',
    ].join('\n');
    const caisoZip = buildSingleZip('caiso_lmp.csv', caisoCsv);

    (axios as any).get = async (url: string) => {
      if (url.includes('geocoding-api.open-meteo.com')) {
        return { data: { results: [{ name: 'Chicago', country: 'United States', latitude: 41.8781, longitude: -87.6298 }] } };
      }
      if (url.includes('archive-api.open-meteo.com/v1/archive')) {
        return {
          data: {
            daily: {
              time: ['2024-07-01'],
              temperature_2m_max: [27.4],
              temperature_2m_min: [18.1],
              precipitation_sum: [0.0],
              weather_code: [1],
            },
          },
        };
      }
      if (url.includes('oasis.caiso.com/oasisapi/SingleZip')) {
        return { data: caisoZip };
      }
      if (url.includes('mempool.space/api/block-height/840000')) {
        return { data: '0000000000000000000320283a032748cef8227873ff4872689bf23f1cda83a5' };
      }
      if (url.includes('mempool.space/api/v1/block/0000000000000000000320283a032748cef8227873ff4872689bf23f1cda83a5')) {
        return {
          data: {
            height: 840000,
            timestamp: 1713571767,
            difficulty: 86388558925171.03,
            extras: { totalFees: 3762583677 },
          },
        };
      }
      if (url.includes('coins.llama.fi/prices/historical/1713571767/coingecko:bitcoin')) {
        return { data: { coins: { 'coingecko:bitcoin': { price: 63850 } } } };
      }
      if (url.includes('api.frankfurter.dev/v1/2024-06-15')) {
        return { data: { base: 'USD', date: '2024-06-14', rates: { EUR: 0.9345, GBP: 0.788 } } };
      }
      if (url.includes('basketball/nba/scoreboard')) {
        return {
          data: {
            events: [
              {
                name: 'Los Angeles Lakers at Phoenix Suns',
                date: '2026-12-07T03:00Z',
                competitions: [
                  {
                    status: { type: { state: 'post', completed: true, shortDetail: 'Final' } },
                    competitors: [
                      { homeAway: 'home', score: '112', team: { displayName: 'Phoenix Suns', shortDisplayName: 'Suns' } },
                      { homeAway: 'away', score: '118', team: { displayName: 'Los Angeles Lakers', shortDisplayName: 'Lakers' } },
                    ],
                  },
                ],
              },
            ],
          },
        };
      }
      if (url.includes('football/nfl/scoreboard')) {
        return {
          data: {
            events: [
              {
                name: 'Los Angeles Rams vs Seattle Seahawks',
                date: '2026-12-07T21:25Z',
                competitions: [
                  {
                    status: { type: { state: 'post', completed: true, shortDetail: 'Final' } },
                    competitors: [
                      { homeAway: 'home', score: '24', team: { displayName: 'Los Angeles Rams', shortDisplayName: 'Rams' } },
                      { homeAway: 'away', score: '21', team: { displayName: 'Seattle Seahawks', shortDisplayName: 'Seahawks' } },
                    ],
                  },
                ],
              },
            ],
          },
        };
      }
      if (url.includes('site.api.espn.com')) {
        return { data: { events: [], sports: [] } };
      }
      throw new Error(`Unexpected GET in upgrade regression test: ${url}`);
    };

    const era5Res = createMockRes();
    await handleMinerWeatherForecast(createMockReq({ query: 'Chicago weather on 2024-07-01', location: 'Chicago', date: '2024-07-01' }), era5Res as any);
    assert.strictEqual(era5Res.statusCode, 200);
    assert.strictEqual(era5Res.body.source, 'open-meteo-era5-archive');
    assert.strictEqual(era5Res.body.temp_max_c, 27.4);
    assert.strictEqual(era5Res.body.temp_min_c, 18.1);

    const caisoRes = createMockRes();
    await handleMinerGridPowerPrice(createMockReq({ query: 'Current CAISO NP15 day ahead LMP', node_or_zone: 'NP15' }), caisoRes as any);
    assert.strictEqual(caisoRes.statusCode, 200);
    assert.strictEqual(caisoRes.body.source, 'caiso-oasis-live');
    assert.strictEqual(caisoRes.body.lmp_usd_per_mwh, 47.82);

    const hpHistRes = createMockRes();
    await handleMinerHashprice(createMockReq({ query: 'Bitcoin hashprice at block 840000' }), hpHistRes as any);
    assert.strictEqual(hpHistRes.statusCode, 200);
    assert.strictEqual(hpHistRes.body.block_height, 840000);
    assert.strictEqual(typeof hpHistRes.body.hashprice_sats_per_ph_day, 'number');
    assert.ok(hpHistRes.body.hashprice_sats_per_ph_day > 0);
    assert.ok(hpHistRes.body.hashprice_usd_per_ph_day > 0);

    const sportsNbaRes = createMockRes();
    await handleMinerSportsScore(createMockReq({ query: 'Los Angeles Lakers latest NBA score' }), sportsNbaRes as any);
    assert.strictEqual(sportsNbaRes.statusCode, 200);
    assert.strictEqual(sportsNbaRes.body.league, 'NBA');
    assert.ok(sportsNbaRes.body.away_team.includes('Lakers'));
    assert.strictEqual(typeof sportsNbaRes.body.home_score, 'number');
    assert.strictEqual(sportsNbaRes.body.match_status, 'Final');

    const histFxRes = createMockRes();
    await handleMinerCurrencyExchange(createMockReq({ query: 'EUR/USD exchange rate on 2024-06-15' }), histFxRes as any);
    assert.strictEqual(histFxRes.statusCode, 200);
    assert.strictEqual(histFxRes.body.source, 'ecb-historical-2024-06-15');
    assert.ok(Math.abs(histFxRes.body.rate - 1 / 0.9345) < 0.01);

    console.log('   ✓ Verified ERA5 historical weather, CAISO OASIS ZIP LMP, block-height hashprice, Lakers NBA disambiguation, and historical FX.');
  } finally {
    (axios as any).get = origGet2;
  }

  // Verify bundled multi-list sanctions snapshot, NLP subject extraction, transliteration,
  // BTC/TRX/ETH digital-currency addresses, and zero false-positive phrase traps.
  {
    const boutQ = createMockRes();
    await handleMinerSanctionsScreening(createMockReq({ query: 'Is Viktor Bout on the OFAC SDN sanctions list?' }), boutQ as any);
    assert.strictEqual(boutQ.statusCode, 200);
    assert.strictEqual(boutQ.body.name, 'Viktor Bout');
    assert.strictEqual(boutQ.body.matched, true);
    assert.strictEqual(boutQ.body.match_score, 1.0);

    const acmeQ = createMockRes();
    await handleMinerSanctionsScreening(createMockReq({ query: 'Screen Acme Corp against OFAC sanctions' }), acmeQ as any);
    assert.strictEqual(acmeQ.statusCode, 200);
    assert.strictEqual(acmeQ.body.name, 'Acme Corp');
    assert.strictEqual(acmeQ.body.matched, false);
    assert.strictEqual(acmeQ.body.match_score, 0.0);

    const fpTrap = createMockRes();
    await handleMinerSanctionsScreening(createMockReq({ query: 'Is Example Bank LLC an OFAC listed company?' }), fpTrap as any);
    assert.strictEqual(fpTrap.statusCode, 200);
    assert.strictEqual(fpTrap.body.matched, false);

    for (const sName of ['Yevgeny Prigozhin', 'Igor Sechin', 'Sergei Shoigu', 'Elvira Nabiullina', 'Mikhail Fridman']) {
      const sRes = createMockRes();
      await handleMinerSanctionsScreening(createMockReq({ query: `Screen ${sName} against OFAC, EU, and UN sanctions lists` }), sRes as any);
      assert.strictEqual(sRes.statusCode, 200);
      assert.strictEqual(sRes.body.matched, true, `Expected sanctioned match for ${sName}`);
      assert.strictEqual(sRes.body.name, sName);
      assert.ok(sRes.body.matches.length >= 1);
    }

    for (const [qText, expectedName, expectedMatched] of [
      ['Verify whether Sergei Shoigu is on any sanctions list', 'Sergei Shoigu', true],
      ['Is Mikhail Fridman on EU or UK sanctions lists?', 'Mikhail Fridman', true],
      ['Has Roman Abramovich been sanctioned by UK OFSI or the EU?', 'Roman Abramovich', true],
    ] as const) {
      const qRes = createMockRes();
      await handleMinerSanctionsScreening(createMockReq({ query: qText }), qRes as any);
      assert.strictEqual(qRes.statusCode, 200);
      assert.strictEqual(qRes.body.name, expectedName);
      assert.strictEqual(qRes.body.matched, expectedMatched);
    }

    for (const addr of ['0x098B716B8Aaf21512996dC57EB0615e2383E2f96', '3Lpoy53K625zVeE47ZasiG5jGkAxJ27kh1', 'TNiq9AXBp9EjUqhDhrwrfvAA8U3GUQZH81']) {
      const aRes = createMockRes();
      await handleMinerSanctionsScreening(createMockReq({ query: `Screen wallet ${addr}` }), aRes as any);
      assert.strictEqual(aRes.statusCode, 200);
      assert.strictEqual(aRes.body.matched, true, `Expected sanctioned crypto address match for ${addr}`);
      assert.strictEqual(aRes.body.match_score, 1.0);
    }

    console.log('   ✓ Verified bundled multi-list sanctions snapshot, clean entity extraction, transliteration, crypto addresses, and 0 false positives.');
  }

  console.log('--- All Weak-Intent Regression Tests Passed! ---\n');
}

runIntentRegressions().catch((err) => {
  console.error('✗ Regression Test Failed:', err);
  process.exit(1);
});
