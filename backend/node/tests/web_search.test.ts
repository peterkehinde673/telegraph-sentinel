import axios from 'axios';
import { calculateWebRisk, handleMinerWebSearch, searchWeb } from '../src/web_search';
import { generateDefaultSentinelYaml } from '../src/telegraph/yaml';

const webSearchSpec = generateDefaultSentinelYaml().endpoints
  .find((endpoint) => endpoint.intent === 'WEB_SEARCH_GENERAL' || endpoint.intent === 'WEB_SEARCH');
if (!webSearchSpec?.description.includes('Gemini Google Search grounding')
  || !webSearchSpec.description.includes('Tavily as a fallback')) {
  throw new Error('WEB_SEARCH spec must describe its primary provider and fallback');
}

const clean = {
  query: 'What is the latest Ethereum upgrade?',
  answer: 'Ethereum developers announced a routine network upgrade.',
  results: [{ title: 'Ethereum update', url: 'https://example.com/eth', content: 'Routine network upgrade information.', score: 0.9 }],
  timestamp: new Date().toISOString(),
  source: 'tavily' as const,
};

const incident = {
  ...clean,
  answer: 'A protocol was hacked and drained after a vulnerability was exploited.',
};

if (calculateWebRisk(clean) !== 10) throw new Error('Clean web-risk classification failed');
if (calculateWebRisk(incident) !== 85) throw new Error('Incident web-risk classification failed');

async function runFallbackTests() {
  const originalPost = axios.post;
  const originalGet = axios.get;
  const previousGeminiKey = process.env.GEMINI_API_KEY;
  const previousTavilyKey = process.env.TAVILY_API_KEY;
  const previousModel = process.env.GEMINI_SEARCH_MODEL;
  const calls: string[] = [];
  const warnings: string[] = [];
  const originalWarn = console.warn;

  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.TAVILY_API_KEY = 'test-tavily-key';
  process.env.GEMINI_SEARCH_MODEL = 'gemini-2.5-flash';
  (axios as any).post = async (url: string) => {
    calls.push(url);
    if (url.includes('generativelanguage.googleapis.com')) {
      throw {
        response: { status: 404, data: { error: { message: 'Model gemini-2.5-flash not found' } } },
        message: 'Request failed with status code 404',
        config: { headers: { 'x-goog-api-key': 'test-gemini-key' } },
      };
    }
    return {
      data: {
        answer: 'A grounded answer from the fallback provider.',
        results: [{ title: 'Fallback source', url: 'https://example.com/fallback', content: 'Fallback evidence.', score: 0.9 }],
      },
    };
  };

  console.warn = (...args: any[]) => { warnings.push(args.map(String).join(' ')); };

  try {
    const fallback = await searchWeb('fallback regression query 1');
    if (fallback?.source !== 'tavily' || calls.length !== 2
      || !calls[0].includes('/v1beta/models/gemini-2.5-flash:generateContent')
      || calls[1] !== 'https://api.tavily.com/search') {
      throw new Error('Tavily must be attempted and returned after Gemini fails with HTTP 404');
    }
    const diagnostic = warnings.join(' ');
    if (!diagnostic.includes('gemini-2.5-flash') || !diagnostic.includes('Model gemini-2.5-flash not found')) {
      throw new Error('Gemini diagnostics must include the configured model and provider error message');
    }
    if (diagnostic.includes('test-gemini-key') || diagnostic.includes('x-goog-api-key')) {
      throw new Error('Gemini diagnostics must not expose API keys or request headers');
    }

    (axios as any).post = async () => {
      throw { response: { status: 404 }, message: 'Provider unavailable' };
    };
    (axios as any).get = async () => {
      throw { response: { status: 503 }, message: 'Keyless search unreachable' };
    };
    const unavailable = await searchWeb('fallback regression query 2');
    if (unavailable !== null) throw new Error('WEB_SEARCH must return unavailable when all providers fail');
  } finally {
    (axios as any).post = originalPost;
    (axios as any).get = originalGet;
    console.warn = originalWarn;
    if (previousGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousGeminiKey;
    if (previousTavilyKey === undefined) delete process.env.TAVILY_API_KEY;
    else process.env.TAVILY_API_KEY = previousTavilyKey;
    if (previousModel === undefined) delete process.env.GEMINI_SEARCH_MODEL;
    else process.env.GEMINI_SEARCH_MODEL = previousModel;
  }
}

function createResponse() {
  return {
    statusCode: 200,
    body: undefined as any,
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.body = body; return this; },
  };
}

async function runHandlerAliasTests() {
  const originalGet = axios.get;
  const previousGeminiKey = process.env.GEMINI_API_KEY;
  const previousTavilyKey = process.env.TAVILY_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.TAVILY_API_KEY;

  try {
    // 1. Keyless live search succeeds across query/body/input parameter shapes
    (axios as any).get = async (url: string) => {
      if (url.includes('news.google.com/rss')) {
        return {
          data: '<rss><channel><item><title>Bitcoin ETF Sees Fresh Inflows</title><link>https://example.com/btc-etf</link><pubDate>Mon, 20 Nov 2026 10:00:00 GMT</pubDate><description>Spot ETF activity expanded.</description></item></channel></rss>',
        };
      }
      throw new Error('offline mock');
    };

    for (const reqMock of [
      { query: { q: 'crypto news' } },
      { body: { query: 'crypto news' } },
      { body: { input: { question: 'crypto news' } } },
      { query: { search: 'crypto news' } },
    ]) {
      const res = createResponse();
      await handleMinerWebSearch(reqMock as any, res as any);
      if (res.statusCode !== 200 || res.body.status !== 'success') {
        throw new Error(`Keyless live search must succeed across aliases for ${JSON.stringify(reqMock)}, got ${res.statusCode}`);
      }
      if (!Array.isArray(res.body.hits) || !Array.isArray(res.body.results) || res.body.results.length === 0) {
        throw new Error('Both hits and results arrays must be populated on success');
      }
      if (!res.body.summary || res.body.summary !== res.body.answer) {
        throw new Error('summary and answer must match');
      }
      if (typeof res.body.confidence !== 'number' || res.body.confidence !== res.body.confidence_score || res.body.confidence <= 0) {
        throw new Error('confidence and confidence_score must match and be positive');
      }
    }

    // 2. When ALL providers (configured + keyless) fail, return honest HTTP 503 unavailable
    (axios as any).get = async () => {
      throw new Error('All upstream feeds unreachable');
    };
    const unavailableRes = createResponse();
    await handleMinerWebSearch({ query: { q: 'all providers offline query' } } as any, unavailableRes as any);
    if (unavailableRes.statusCode !== 503 || unavailableRes.body.status !== 'unavailable') {
      throw new Error(`All-provider failure must return HTTP 503 unavailable, got ${unavailableRes.statusCode}`);
    }
    if (!Array.isArray(unavailableRes.body.hits) || !Array.isArray(unavailableRes.body.results)) {
      throw new Error('Both hits and results arrays must be present in unavailable response');
    }
    if (unavailableRes.body.confidence !== 0.0 || unavailableRes.body.confidence_score !== 0.0) {
      throw new Error('Unavailable search must report 0.0 confidence');
    }
    if (!unavailableRes.body.summary || unavailableRes.body.summary !== unavailableRes.body.answer) {
      throw new Error('summary and answer must match');
    }
  } finally {
    (axios as any).get = originalGet;
    if (previousGeminiKey !== undefined) process.env.GEMINI_API_KEY = previousGeminiKey;
    if (previousTavilyKey !== undefined) process.env.TAVILY_API_KEY = previousTavilyKey;
  }
}

console.log('✓ Web search risk classification tests passed.');
runFallbackTests().then(async () => {
  console.log('✓ Gemini 404 → Tavily fallback and dual-provider failure tests passed.');
  await runHandlerAliasTests();
  console.log('✓ Web search express handler query/body/input aliases, hits, and summary verified.');
}).catch((error) => {
  console.error('✗ Web search fallback test failed:', error.message);
  process.exit(1);
});
