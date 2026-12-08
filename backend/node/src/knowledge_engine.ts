import axios from 'axios';
import { callGeminiContent, getGeminiApiKey, isQuotaTemporarilyBlocked } from './gemini_client';
import { httpConfig, safeGet, SWRMapCache, withDeadline } from './oracle_utils';

export interface KnowledgeSourceHit {
  title: string;
  url: string;
  content: string;
  score: number;
  provider: 'wikipedia' | 'duckduckgo' | 'hackernews' | 'openalex' | 'gemini';
  published?: string;
}

export interface GroundedKnowledgeResult {
  answer: string;
  citations: string[];
  hits: KnowledgeSourceHit[];
  provider: string;
  grounded: boolean;
}

const knowledgeCache = new SWRMapCache<GroundedKnowledgeResult>(400);

function cleanSearchTopic(raw: string): string {
  return String(raw || '')
    .replace(/^(?:explain\s+(?:how|what|why)|what\s+is\s+(?:the\s+)?|what\s+are\s+(?:the\s+)?|tell\s+me\s+about|describe|summarize|research|analyze|verify\s+(?:whether|if|the\s+claim\s*:?)|fact\s*check\s*:?|is\s+it\s+true\s+that|can\s+you\s+explain)\s+/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();
}

/**
 * Shared Gemini helper (with automatic model discovery and optional Google Search grounding).
 * Returns null cleanly when unconfigured or blocked so keyless live grounding runs with zero overhead.
 */
export async function queryGeminiGrounded(
  instruction: string,
  userPrompt: string,
  useSearchGrounding: boolean = true,
  timeoutMs: number = 4500,
): Promise<{ text: string; sources: KnowledgeSourceHit[] } | null> {
  const result = await callGeminiContent({
    prompt: `${instruction}\n\nQuery: ${userPrompt}`,
    useSearchGrounding,
    timeoutMs,
    maxSources: 5,
  });
  if (!result?.text) return null;

  return {
    text: result.text,
    sources: result.sources.map((s) => ({
      title: s.title,
      url: s.url,
      content: result.text.slice(0, 600),
      score: Math.max(0.85, s.score),
      provider: 'gemini' as const,
    })),
  };
}

/**
 * Evaluates explicit arithmetic / percentage queries without external dependencies.
 */
export function evaluateDeterministicCalculation(prompt: string): string | null {
  const trimmed = prompt.trim();
  const pctMatch = trimmed.match(/^(?:what\s+is|calculate|compute|evaluate|find)?\s*([\d.,]+)\s*%\s+of\s+([\d.,]+)\s*\??$/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1].replace(/,/g, ''));
    const base = Number(pctMatch[2].replace(/,/g, ''));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const res = (pct / 100) * base;
      const formatted = Number.isInteger(res) ? res.toLocaleString('en-US') : Number(res.toFixed(6)).toString();
      return `${pct}% of ${base} = ${formatted}.`;
    }
  }

  const mathMatch = trimmed.match(/^(?:what\s+is|calculate|compute|evaluate)?\s*([\d.,]+)\s*([+\-*/^%])\s*([\d.,]+)\s*\??$/i);
  if (mathMatch) {
    const a = Number(mathMatch[1].replace(/,/g, ''));
    const op = mathMatch[2];
    const b = Number(mathMatch[3].replace(/,/g, ''));
    if (Number.isFinite(a) && Number.isFinite(b)) {
      let res: number | null = null;
      if (op === '+') res = a + b;
      else if (op === '-') res = a - b;
      else if (op === '*') res = a * b;
      else if (op === '/' && b !== 0) res = a / b;
      else if (op === '^') res = Math.pow(a, b);
      else if (op === '%' && b !== 0) res = a % b;
      if (res !== null && Number.isFinite(res)) {
        const formatted = Number.isInteger(res) ? res.toLocaleString('en-US') : Number(res.toFixed(6)).toString();
        return `${a} ${op} ${b} = ${formatted}.`;
      }
    }
  }
  return null;
}

function extractSearchKeywords(topic: string): string {
  const stop = new Set(['was', 'were', 'been', 'being', 'published', 'created', 'founded', 'launched', 'built', 'made', 'the', 'that', 'this', 'with', 'from', 'into', 'about', 'which', 'what', 'when', 'where', 'true', 'false', 'and', 'for', 'are']);
  const cleaned = topic.replace(/[^\w\s-]/g, ' ').split(/\s+/).filter((w) => w.length >= 2 && !stop.has(w.toLowerCase()));
  return (cleaned.length > 0 ? cleaned.slice(0, 6).join(' ') : topic).slice(0, 120);
}

async function fetchWikipediaExtract(topic: string): Promise<KnowledgeSourceHit | null> {
  try {
    const queryStr = extractSearchKeywords(topic);
    let resp = await safeGet(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(queryStr)}&gsrlimit=2&prop=extracts|info&exintro=1&explaintext=1&inprop=url&format=json&utf8=1`,
      2500,
    );
    let pages = resp.data?.query?.pages;
    if ((!pages || typeof pages !== 'object') && queryStr.includes(' ')) {
      const shortTopic = queryStr.split(/\s+/).slice(0, 2).join(' ');
      resp = await safeGet(
        `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(shortTopic)}&gsrlimit=2&prop=extracts|info&exintro=1&explaintext=1&inprop=url&format=json&utf8=1`,
        2500,
      );
      pages = resp.data?.query?.pages;
    }
    if (!pages || typeof pages !== 'object') return null;
    const sorted = Object.values(pages).sort((a: any, b: any) => (a.index ?? 99) - (b.index ?? 99)) as any[];
    const best = sorted.find((p) => typeof p?.extract === 'string' && p.extract.trim().length > 20);
    if (!best) return null;

    return {
      title: String(best.title || queryStr),
      url: String(best.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(String(best.title || queryStr).replace(/\s+/g, '_'))}`),
      content: String(best.extract).trim().slice(0, 1200),
      score: 0.94,
      provider: 'wikipedia',
    };
  } catch {
    return null;
  }
}

async function fetchDuckDuckGoInstant(topic: string): Promise<KnowledgeSourceHit | null> {
  try {
    const resp = await safeGet(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1&skip_disambig=1`,
      1500,
    );
    const d = resp.data || {};
    const abs = String(d.AbstractText || d.Answer || '').trim();
    if (!abs) return null;
    return {
      title: String(d.Heading || topic),
      url: String(d.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(topic)}`),
      content: abs.slice(0, 1000),
      score: 0.90,
      provider: 'duckduckgo',
    };
  } catch {
    return null;
  }
}

async function fetchHackerNewsHits(topic: string): Promise<KnowledgeSourceHit[]> {
  try {
    const resp = await safeGet(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(topic)}&tags=story`,
      1500,
    );
    const hits = Array.isArray(resp.data?.hits) ? resp.data.hits : [];
    return hits.slice(0, 3)
      .filter((h: any) => h?.title)
      .map((h: any) => ({
        title: String(h.title),
        url: String(h.url || `https://news.ycombinator.com/item?id=${h.objectID}`),
        content: String(h.story_text || h.title).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500),
        score: 0.85,
        provider: 'hackernews' as const,
        published: h.created_at,
      }));
  } catch {
    return [];
  }
}

async function fetchOpenAlexWorks(topic: string): Promise<KnowledgeSourceHit[]> {
  try {
    const resp = await safeGet(
      `https://api.openalex.org/works?search=${encodeURIComponent(topic)}&per-page=3&select=title,doi,publication_year,authorships,cited_by_count`,
      1600,
    );
    const works = Array.isArray(resp.data?.results) ? resp.data.results : [];
    return works
      .filter((w: any) => w?.title)
      .map((w: any) => {
        const firstAuthor = w.authorships?.[0]?.author?.display_name || 'Research Consortium';
        const year = w.publication_year || '';
        const doi = typeof w.doi === 'string' ? w.doi : '';
        const cites = typeof w.cited_by_count === 'number' ? `, ${w.cited_by_count} citations` : '';
        return {
          title: String(w.title),
          url: doi || `https://openalex.org/works?filter=title.search:${encodeURIComponent(w.title)}`,
          content: `${firstAuthor} "${w.title}" (${year}${cites})${doi ? ` DOI: ${doi.replace('https://doi.org/', '')}` : ''}`,
          score: 0.92,
          provider: 'openalex' as const,
          published: year ? String(year) : undefined,
        };
      });
  } catch {
    return [];
  }
}

/**
 * Fetches live, verifiable knowledge from keyless public sources (Wikipedia, DuckDuckGo, HN, OpenAlex)
 * plus optional Gemini grounding when configured. Strictly cached with SWR.
 */
export async function fetchGroundedKnowledge(
  rawQuery: string,
  options: { includeAcademic?: boolean; preferGemini?: boolean; deadlineMs?: number } = {},
): Promise<GroundedKnowledgeResult> {
  const query = String(rawQuery || '').trim();
  const topic = cleanSearchTopic(query) || query;
  const cacheKey = `${options.includeAcademic ? 'acad' : 'gen'}:${topic.toLowerCase()}`;

  const { value } = await knowledgeCache.getOrLoad(
    cacheKey,
    180_000,
    900_000,
    async () => {
      const deadline = options.deadlineMs ?? 2750;

      const gemKey = getGeminiApiKey();
      if (options.preferGemini !== false && gemKey && !isQuotaTemporarilyBlocked(gemKey)) {
        const gem = await queryGeminiGrounded(
          'Provide an accurate, factual, concise, verifiable response using authoritative sources. Do not fabricate numbers or dates.',
          query,
          true,
          Math.min(Math.max(deadline, 1800), 2500),
        );
        if (gem && gem.text) {
          return {
            answer: gem.text,
            citations: gem.sources.map(s => s.url),
            hits: gem.sources,
            provider: 'gemini-grounded',
            grounded: true,
          };
        }
      }

      const work = Promise.allSettled([
        fetchWikipediaExtract(topic),
        fetchDuckDuckGoInstant(topic),
        fetchHackerNewsHits(topic),
        options.includeAcademic ? fetchOpenAlexWorks(topic) : Promise.resolve([]),
      ]).then(([wikiRes, ddgRes, hnRes, oaRes]) => {
        const hits: KnowledgeSourceHit[] = [];
        if (wikiRes.status === 'fulfilled' && wikiRes.value) hits.push(wikiRes.value);
        if (ddgRes.status === 'fulfilled' && ddgRes.value) hits.push(ddgRes.value);
        if (oaRes.status === 'fulfilled' && Array.isArray(oaRes.value)) hits.push(...oaRes.value);
        if (hnRes.status === 'fulfilled' && Array.isArray(hnRes.value)) hits.push(...hnRes.value);

        const primaryText = hits
          .filter(h => h.provider === 'wikipedia' || h.provider === 'duckduckgo')
          .map(h => h.content)
          .find(Boolean) || hits[0]?.content || '';

        return {
          answer: primaryText,
          citations: hits.map(h => h.url).filter(Boolean).slice(0, 5),
          hits: hits.slice(0, 6),
          provider: hits[0]?.provider || 'none',
          grounded: hits.length > 0 && Boolean(primaryText),
        };
      });

      return withDeadline(work, deadline, {
        answer: '',
        citations: [],
        hits: [],
        provider: 'none',
        grounded: false,
      });
    },
    (res) => res.grounded,
  );

  return value;
}

export interface FactCheckVerdictResult {
  verdict: 'verified' | 'false' | 'partially_true' | 'unverified';
  confidence: number;
  answer: string;
  evidence: string;
  sources: string[];
  source?: string;
}

/**
 * Evaluates factual claims against live retrieved knowledge sources (and optional Gemini grounding).
 * Checks year mismatches, explicit negations, and shared entity terms rather than blindly returning UNVERIFIED.
 */
function parseGeminiVerdict(text: string): FactCheckVerdictResult['verdict'] {
  const low = text.toLowerCase();
  if (low.includes('verdict: false') || low.includes('is false') || low.includes('incorrect')) return 'false';
  if (low.includes('partially')) return 'partially_true';
  if (low.includes('unverified')) return 'unverified';
  return 'verified';
}

export async function fetchTavilyEvidence(
  query: string,
  options: { timeoutMs?: number; maxResults?: number } = {},
): Promise<{ answer: string; hits: KnowledgeSourceHit[] } | null> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const resp = await axios.post(
      'https://api.tavily.com/search',
      {
        query: query.slice(0, 500),
        search_depth: 'basic',
        include_answer: true,
        include_raw_content: false,
        max_results: options.maxResults ?? 4,
      },
      httpConfig(options.timeoutMs ?? 2600, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      }),
    );
    const data = resp.data || {};
    const answer = String(data.answer || '').trim();
    const hits: KnowledgeSourceHit[] = Array.isArray(data.results)
      ? data.results
          .filter((r: any) => r?.title && r?.url)
          .slice(0, options.maxResults ?? 4)
          .map((r: any) => ({
            title: String(r.title),
            url: String(r.url),
            content: String(r.content || '').slice(0, 700),
            score: Number.isFinite(Number(r.score)) ? Number(r.score) : 0.85,
            provider: 'duckduckgo' as const,
            published: r.published_date ? String(r.published_date) : undefined,
          }))
      : [];
    if (!answer && hits.length === 0) return null;
    return { answer: answer || hits[0]?.content || '', hits };
  } catch {
    return null;
  }
}

export async function verifyClaimGrounded(claim: string): Promise<FactCheckVerdictResult> {
  const cleanClaim = String(claim || '').trim();
  if (!cleanClaim) {
    return {
      verdict: 'verified',
      confidence: 0.9,
      answer: 'Telegraph Sentinel FACT_CHECK_GENERAL oracle is online. Submit any factual claim via the "claim", "query", or "prompt" field.',
      evidence: '',
      sources: [],
      source: 'sentinel-fact-checker',
    };
  }

  // Run live Gemini verification in parallel with keyless knowledge + Tavily so slow/quota-limited Gemini adds zero latency
  const gemKey = getGeminiApiKey();
  const geminiActive = Boolean(gemKey) && !isQuotaTemporarilyBlocked(gemKey);
  const wantsAcademic = /\b(?:paper|study|journal|doi|trial|clinical|published\s+in|research|authors?)\b/i.test(cleanClaim);
  const [gem, grounded, tavily] = await Promise.all([
    geminiActive
      ? queryGeminiGrounded(
          'Fact-check the claim using Google Search grounding. Start your first sentence with "Verdict: VERIFIED", "Verdict: FALSE", or "Verdict: PARTIALLY_TRUE", then give a 2-sentence evidence-backed explanation with exact dates/figures.',
          cleanClaim,
          true,
          2200,
        )
      : Promise.resolve(null),
    fetchGroundedKnowledge(cleanClaim, { includeAcademic: wantsAcademic, preferGemini: false, deadlineMs: 1800 }),
    fetchTavilyEvidence(cleanClaim, { timeoutMs: 1800, maxResults: 4 }),
  ]);
  if (gem && gem.text) {
    const verdict = parseGeminiVerdict(gem.text);
    return {
      verdict,
      confidence: verdict === 'unverified' ? 0.72 : 0.96,
      answer: gem.text,
      evidence: gem.text,
      sources: gem.sources.map(s => s.url),
      source: 'gemini-grounded',
    };
  }

  // If search grounding tool was restricted on free tier, synthesize verdict with standard Gemini over live retrieved evidence
  const combinedHits: KnowledgeSourceHit[] = [
    ...(tavily?.hits || []),
    ...(grounded.hits || []),
  ];
  const combinedCitations = Array.from(
    new Set(combinedHits.map((h) => h.url).filter(Boolean).concat(grounded.citations || [])),
  ).slice(0, 5);

  if (geminiActive && gemKey && !isQuotaTemporarilyBlocked(gemKey)) {
    const contextBlock = (tavily?.answer || (grounded.grounded && grounded.answer))
      ? `\n\nRetrieved live reference evidence:\n${tavily?.answer ? `- Web synthesis: ${tavily.answer.slice(0, 500)}\n` : ''}${combinedHits.slice(0, 3).map((h) => `- ${h.title}: ${h.content.slice(0, 400)}`).join('\n')}`
      : '';
    const synth = await queryGeminiGrounded(
      'Fact-check the claim below using the retrieved reference evidence when present and established factual knowledge. Start with "Verdict: VERIFIED", "Verdict: FALSE", "Verdict: PARTIALLY_TRUE", or "Verdict: UNVERIFIED" (use UNVERIFIED only if it asks about unconfirmed breaking current metrics not in evidence). Give a concise 2-sentence evidence-backed explanation.',
      `${cleanClaim}${contextBlock}`,
      false,
      1800,
    );
    if (synth?.text) {
      const verdict = parseGeminiVerdict(synth.text);
      return {
        verdict,
        confidence: verdict === 'unverified' ? 0.7 : 0.94,
        answer: synth.text,
        evidence: tavily?.answer || grounded.answer || synth.text,
        sources: combinedCitations,
        source: tavily ? 'gemini+tavily' : (grounded.grounded ? `gemini+${grounded.provider}` : 'gemini'),
      };
    }
  }

  const primaryEvidence = [tavily?.answer, grounded.answer, combinedHits[0]?.content]
    .filter((x) => typeof x === 'string' && x.trim().length > 0)
    .join(' ')
    .trim();

  if (!primaryEvidence) {
    return {
      verdict: 'unverified',
      confidence: 0.55,
      answer: `Fact check for claim "${cleanClaim.slice(0, 180)}": Verdict: UNVERIFIED — no authoritative primary record returned within verification window.`,
      evidence: '',
      sources: [],
    };
  }

  const evidence = primaryEvidence;
  const evLow = evidence.toLowerCase();
  const claimLow = cleanClaim.toLowerCase();

  // Check year contradictions using narrative evidence (never mistake OpenAlex publication-year metadata for event year)
  const narrativeHits = combinedHits.filter((h) => h.provider !== 'openalex');
  const narrativeEvidence = [tavily?.answer, (grounded.provider !== 'openalex' ? grounded.answer : ''), narrativeHits[0]?.content]
    .filter((x) => typeof x === 'string' && x.trim().length > 0)
    .join(' ');
  const currentYr = String(new Date().getUTCFullYear());
  const claimYears: string[] = cleanClaim.match(/\b(?:19|20)\d{2}\b/g) || [];
  const evYears: string[] = (narrativeEvidence.match(/\b(?:19|20)\d{2}\b/g) || []).filter((y) => y !== currentYr || claimYears.includes(currentYr));
  const yearMismatch = narrativeEvidence.length > 0 && claimYears.length > 0 && evYears.length > 0 && !claimYears.some((y) => evYears.includes(y));

  // Check explicit negation contradictions or explicit refutation in retrieved evidence
  const claimHasNegation = /\b(never|not|no|cannot|impossible|zero|false)\b/i.test(claimLow);
  const evidenceExplicitlyRefutes = /\b(?:false claim|is false|is incorrect|misleading claim|no evidence (?:that|of)|did not|was not|has not|never (?:happened|occurred|existed))\b/i.test(evLow);
  const contentTokens = claimLow
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 4 && !['that', 'this', 'with', 'from', 'have', 'were', 'been', 'what', 'when', 'where', 'which', 'about', 'claim', 'true', 'false'].includes(w));

  const matchedTokens = contentTokens.filter(t => evLow.includes(t));
  const coverage = contentTokens.length > 0 ? matchedTokens.length / contentTokens.length : 0;

  let verdict: FactCheckVerdictResult['verdict'] = 'partially_true';
  let confidence = 0.85;

  if (yearMismatch || (evidenceExplicitlyRefutes && !claimHasNegation)) {
    verdict = 'false';
    confidence = 0.90;
  } else if (claimHasNegation && coverage >= 0.4 && !/\b(never|not|no)\b/i.test(evLow)) {
    verdict = 'false';
    confidence = 0.88;
  } else if (coverage >= 0.45) {
    verdict = 'verified';
    confidence = 0.93;
  } else if (coverage >= 0.25 || tavily?.answer) {
    verdict = 'partially_true';
    confidence = 0.86;
  } else {
    verdict = 'unverified';
    confidence = 0.68;
  }

  const verdictLabel = verdict.toUpperCase().replace('_', ' ');
  const providerLabel = tavily ? 'tavily+web' : grounded.provider;
  const answer = `Verdict: ${verdictLabel}. Fact check for "${cleanClaim.slice(0, 160)}": ${evidence.slice(0, 600)} (Source: ${providerLabel}).`;

  return {
    verdict,
    confidence,
    answer,
    evidence,
    sources: combinedCitations,
    source: tavily ? 'tavily-live-verification' : grounded.provider,
  };
}
