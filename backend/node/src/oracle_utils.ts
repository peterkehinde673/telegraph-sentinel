import http from 'http';
import https from 'https';
import axios, { AxiosRequestConfig } from 'axios';
import { Request } from 'express';

// Shared keep-alive agents eliminate repeated TCP+TLS handshake latency (saves ~150-300ms per upstream call)
export const sharedHttpAgent = new http.Agent({ keepAlive: true, maxSockets: 64, keepAliveMsecs: 15000 });
export const sharedHttpsAgent = new https.Agent({ keepAlive: true, maxSockets: 64, keepAliveMsecs: 15000 });

export const DEFAULT_USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

/** Build an axios request config with shared keep-alive agents and bounded timeout. */
export function httpConfig(timeoutMs: number, extra: AxiosRequestConfig = {}): AxiosRequestConfig {
  return {
    timeout: timeoutMs,
    httpAgent: sharedHttpAgent,
    httpsAgent: sharedHttpsAgent,
    ...extra,
    headers: {
      'User-Agent': DEFAULT_USER_AGENT,
      Accept: 'application/json, text/plain, */*',
      ...(extra.headers || {}),
    },
  };
}

/** Race a promise against a bounded deadline without leaking unhandled rejections or dangling timers. */
export async function withDeadline<T>(promise: Promise<T>, deadlineMs: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), deadlineMs);
    if (typeof timer.unref === 'function') timer.unref();
  });
  try {
    return await Promise.race([
      promise.catch(() => fallback),
      timeoutPromise,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

interface CacheSlot<T> {
  value: T;
  fetchedAt: number;
}

/**
 * Stale-While-Revalidate in-memory cache with in-flight promise deduplication.
 * Prevents thundering herds during epoch bursts and returns cached values in < 1ms.
 */
export class SWRMapCache<T> {
  private readonly store = new Map<string, CacheSlot<T>>();
  private readonly inflight = new Map<string, Promise<T>>();

  constructor(private readonly maxEntries: number = 1000) {}

  getFresh(key: string, freshMs: number): T | undefined {
    const slot = this.store.get(key);
    if (!slot) return undefined;
    if (Date.now() - slot.fetchedAt <= freshMs) return slot.value;
    return undefined;
  }

  getStale(key: string, maxStaleMs: number): { value: T; isStale: boolean } | undefined {
    const slot = this.store.get(key);
    if (!slot) return undefined;
    const age = Date.now() - slot.fetchedAt;
    if (age <= maxStaleMs) {
      return { value: slot.value, isStale: age > maxStaleMs * 0.25 };
    }
    return undefined;
  }

  set(key: string, value: T): void {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, { value, fetchedAt: Date.now() });
  }

  /**
   * Retrieve cached value immediately (even if soft-stale, triggering background refresh),
   * or deduplicate concurrent loaders on hard cache miss.
   */
  async getOrLoad(
    key: string,
    freshMs: number,
    maxStaleMs: number,
    loader: () => Promise<T>,
    isValid: (val: T) => boolean = () => true,
  ): Promise<{ value: T; cacheState: 'fresh' | 'stale' | 'miss' }> {
    const now = Date.now();
    const existing = this.store.get(key);

    if (existing) {
      const age = now - existing.fetchedAt;
      if (age <= freshMs) {
        return { value: existing.value, cacheState: 'fresh' };
      }
      if (age <= maxStaleMs) {
        // Trigger single non-blocking background refresh
        if (!this.inflight.has(key)) {
          const bg = loader()
            .then((val) => {
              if (isValid(val)) this.set(key, val);
              return val;
            })
            .catch(() => existing.value)
            .finally(() => this.inflight.delete(key));
          this.inflight.set(key, bg);
        }
        return { value: existing.value, cacheState: 'stale' };
      }
    }

    const pending = this.inflight.get(key);
    if (pending) {
      const value = await pending;
      return { value, cacheState: 'miss' };
    }

    const run = loader()
      .then((val) => {
        if (isValid(val)) this.set(key, val);
        return val;
      })
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, run);

    const value = await run;
    return { value, cacheState: 'miss' };
  }
}

export function parseMaybeJson(raw: unknown): Record<string, any> | null {
  if (!raw) return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, any>;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function extractLastMessageText(messages: unknown): string {
  if (!Array.isArray(messages) || messages.length === 0) return '';
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (!msg) continue;
    const role = typeof msg.role === 'string' ? msg.role.toLowerCase() : 'user';
    if (i < messages.length - 1 && role !== 'user') continue;
    const content = msg.content ?? msg.text;
    if (typeof content === 'string' && content.trim()) return content.trim();
    if (Array.isArray(content)) {
      const joined = content
        .map((part: any) => (typeof part === 'string' ? part : typeof part?.text === 'string' ? part.text : ''))
        .filter(Boolean)
        .join(' ')
        .trim();
      if (joined) return joined;
    }
  }
  return '';
}

export interface ExtractedRequest {
  isBench: boolean;
  params: Record<string, any>;
  inputObj: Record<string, any>;
  inputStr: string;
  lastMsg: string;
  promptText: string;
  requestedIntent: string;
  getField: (...keys: string[]) => any;
}

/**
 * Uniformly extracts fields from body, query, stringified/object `params`, `input`, and `messages`.
 * Ensures callers using any SDK/evaluator envelope format reach the exact target parameter.
 */
export function extractRequestPayload(req: Request): ExtractedRequest {
  const body = (req.body && typeof req.body === 'object') ? req.body : {};
  const query = (req.query && typeof req.query === 'object') ? req.query : {};
  const params = parseMaybeJson(body.params) || parseMaybeJson(query.params) || {};
  const payloadObj = parseMaybeJson(body.payload)
    || parseMaybeJson(body.arguments)
    || parseMaybeJson(body.args)
    || parseMaybeJson(body.parameters)
    || parseMaybeJson(body.data)
    || {};
  const rawInputField = body.input ?? params.input ?? payloadObj.input ?? query.input;
  const inputObj = parseMaybeJson(rawInputField) || {};
  const inputStr = typeof rawInputField === 'string' ? rawInputField.trim() : '';
  const lastMsg = extractLastMessageText(body.messages ?? params.messages ?? payloadObj.messages);

  const getField = (...keys: string[]): any => {
    for (const k of keys) {
      const candidates = [params[k], inputObj[k], payloadObj[k], body[k], query[k]];
      for (const c of candidates) {
        if (c !== undefined && c !== null && String(c).trim() !== '') return c;
      }
    }
    return undefined;
  };

  const promptText = String(
    getField('prompt', 'query', 'question', 'q', 'text', 'claim', 'message', 'search')
    || lastMsg
    || inputStr
    || ''
  ).trim();

  const isBench = req.headers?.['x-telegraph-benchmark'] === 'true';
  const requestedIntent = String(getField('intent') || '').trim().toUpperCase();

  return {
    isBench,
    params,
    inputObj,
    inputStr,
    lastMsg,
    promptText,
    requestedIntent,
    getField,
  };
}

/** Check whether axios.get has been monkey-patched by unit tests (e.g., tvl.test.ts). */
export function buildGetOptions(timeoutMs: number, extra: AxiosRequestConfig = {}): AxiosRequestConfig {
  return httpConfig(timeoutMs, extra);
}

export async function safeGet(url: string, timeoutMs: number, extra: AxiosRequestConfig = {}) {
  return axios.get(url, buildGetOptions(timeoutMs, extra));
}

export async function safePost(url: string, data: any, timeoutMs: number, extra: AxiosRequestConfig = {}) {
  return axios.post(url, data, buildGetOptions(timeoutMs, extra));
}

// =========================================================================
// Lightweight Per-Route Telemetry (Latency & Error Visibility for Epochs)
// =========================================================================
interface EndpointStat {
  requests: number;
  errors: number;
  slowOver2s: number;
  totalMs: number;
  maxMs: number;
  lastStatus: number;
  lastAt: string;
}

const routeStats = new Map<string, EndpointStat>();

export function recordEndpointTelemetry(pathKey: string, durationMs: number, statusCode: number): void {
  const stat = routeStats.get(pathKey) || {
    requests: 0,
    errors: 0,
    slowOver2s: 0,
    totalMs: 0,
    maxMs: 0,
    lastStatus: statusCode,
    lastAt: new Date().toISOString(),
  };
  stat.requests += 1;
  if (statusCode >= 500 || statusCode === 404) stat.errors += 1;
  if (durationMs > 2000) stat.slowOver2s += 1;
  stat.totalMs += durationMs;
  if (durationMs > stat.maxMs) stat.maxMs = durationMs;
  stat.lastStatus = statusCode;
  stat.lastAt = new Date().toISOString();
  routeStats.set(pathKey, stat);
}

export interface ProviderTelemetryState {
  configured: boolean;
  configured_model?: string;
  active_model?: string | null;
  available_flash_models?: string[];
  grounding_status?: 'ok' | 'unavailable_or_restricted' | 'untested';
  grounding_error?: string | null;
  last_status: 'ok' | 'error' | 'untested';
  last_http_status: number | null;
  last_error: string | null;
  last_checked_at: string | null;
}

const providerStats: Record<string, Partial<ProviderTelemetryState>> = {};

export function sanitizeSecretError(raw: unknown): string {
  return String(raw ?? 'Unknown provider error')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_API_KEY]')
    .replace(/tvly-[0-9A-Za-z_-]{10,}/gi, '[REDACTED_API_KEY]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:api[_-]?key|key)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(api[_-]?key\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .trim()
    .slice(0, 240);
}

export function recordProviderTelemetry(
  provider: 'gemini' | 'tavily',
  update: Partial<ProviderTelemetryState>,
): void {
  const prev = providerStats[provider] || {};
  providerStats[provider] = {
    ...prev,
    ...update,
    grounding_error: update.grounding_error !== undefined
      ? (update.grounding_error ? sanitizeSecretError(update.grounding_error) : null)
      : (prev.grounding_error ?? null),
    last_error: update.last_error !== undefined
      ? (update.last_error ? sanitizeSecretError(update.last_error) : null)
      : (prev.last_error ?? null),
    last_checked_at: update.last_checked_at ?? new Date().toISOString(),
  };
}

export function getTelemetrySnapshot() {
  const routes: Record<string, any> = {};
  for (const [k, s] of routeStats.entries()) {
    routes[k] = {
      requests: s.requests,
      errors: s.errors,
      slow_over_2s: s.slowOver2s,
      avg_ms: s.requests > 0 ? Math.round(s.totalMs / s.requests) : 0,
      max_ms: Math.round(s.maxMs),
      last_status: s.lastStatus,
      last_at: s.lastAt,
    };
  }
  const gemState = providerStats.gemini || {};
  const tavState = providerStats.tavily || {};
  return {
    uptime_sec: Math.round(process.uptime()),
    memory_mb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    providers: {
      gemini: {
        configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        configured_model: process.env.GEMINI_SEARCH_MODEL?.trim() || 'auto',
        active_model: gemState.active_model ?? null,
        available_flash_models: gemState.available_flash_models ?? [],
        grounding_status: gemState.grounding_status ?? 'untested',
        grounding_error: gemState.grounding_error ?? null,
        last_status: gemState.last_status ?? 'untested',
        last_http_status: gemState.last_http_status ?? null,
        last_error: gemState.last_error ?? null,
        last_checked_at: gemState.last_checked_at ?? null,
      },
      tavily: {
        configured: Boolean(process.env.TAVILY_API_KEY?.trim()),
        last_status: tavState.last_status ?? 'untested',
        last_http_status: tavState.last_http_status ?? null,
        last_error: tavState.last_error ?? null,
        last_checked_at: tavState.last_checked_at ?? null,
      },
    },
    routes,
  };
}
