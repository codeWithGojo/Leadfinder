/**
 * Safe web loading, shared by the real tools.
 *
 * Every host, including each redirect hop, is resolved first and private or
 * internal addresses are refused: URLs come from search results and the AI, so
 * the server must never be tricked into probing its own network. Responses
 * are size-capped and time-limited.
 *
 * fetch, DNS and TLS are injected (WebDeps) so tests run offline.
 */
import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import { connect as tlsConnect } from "node:tls";
import { ToolError } from "../registry";

export interface TlsInfo {
  /** Certificate is valid and trusted for this hostname. */
  valid: boolean;
  daysLeft: number | null;
  issuer: string | null;
  error: string | null;
}

export interface WebDeps {
  fetch: typeof fetch;
  /** Resolve a hostname to IP addresses. Throw with code ENOTFOUND if it doesn't exist. */
  lookup: (host: string) => Promise<string[]>;
  /** Inspect the TLS certificate on port 443. */
  tls?: (host: string) => Promise<TlsInfo>;
}

export interface FetchOptions {
  timeoutMs?: number;
  maxRedirects?: number;
  maxBytes?: number;
  userAgent?: string;
  method?: "GET" | "HEAD";
}

export function realTls(host: string, timeoutMs = 8000): Promise<TlsInfo> {
  return new Promise((resolve) => {
    const socket = tlsConnect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: timeoutMs });
    const done = (info: TlsInfo) => {
      socket.destroy();
      resolve(info);
    };
    socket.once("secureConnect", () => {
      const cert = socket.getPeerCertificate();
      const days = cert?.valid_to ? Math.floor((Date.parse(cert.valid_to) - Date.now()) / 86_400_000) : null;
      const issuer = typeof cert?.issuer?.O === "string" ? cert.issuer.O : null;
      done({ valid: socket.authorized, daysLeft: days, issuer, error: socket.authorized ? null : String(socket.authorizationError ?? "untrusted") });
    });
    socket.once("timeout", () => done({ valid: false, daysLeft: null, issuer: null, error: "timeout" }));
    socket.once("error", (e: NodeJS.ErrnoException) => done({ valid: false, daysLeft: null, issuer: null, error: e.code ?? e.message }));
  });
}

export const defaultWebDeps: WebDeps = {
  fetch: (...a) => fetch(...a),
  lookup: async (host) => (await dnsLookup(host, { all: true })).map((r) => r.address),
  tls: (host) => realTls(host),
};

/* ---------------- private address check ---------------- */

export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateAddress(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe8") || v6.startsWith("fe9") || v6.startsWith("fea") || v6.startsWith("feb");
}

/** The URL points somewhere we refuse to go. Never retried. */
export class Blocked extends Error {}
/** The domain doesn't exist. An answer, not an error. */
export class NotFound extends Error {}

export async function assertPublicHost(host: string, deps: WebDeps) {
  const h = host.replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) throw new Blocked(`Refused internal host ${host}`);
  let ips: string[];
  if (isIP(h)) ips = [h];
  else {
    try {
      ips = await deps.lookup(h);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "ENOTFOUND" || code === "ENODATA") throw new NotFound(`Domain ${host} does not exist`);
      throw new ToolError(`DNS lookup failed for ${host}: ${code ?? String(err)}`, true);
    }
  }
  if (!ips.length) throw new NotFound(`Domain ${host} has no addresses`);
  if (ips.some(isPrivateAddress)) throw new Blocked(`Refused private address for ${host}`);
}

/* ---------------- fetching ---------------- */

async function readLimited(res: Response, maxBytes: number): Promise<{ text: string; bytes: number; truncated: boolean }> {
  if (!res.body) return { text: "", bytes: 0, truncated: false };
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let truncated = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    if (size >= maxBytes) {
      truncated = true;
      break;
    }
  }
  await reader.cancel().catch(() => undefined);
  const all = new Uint8Array(Math.min(size, maxBytes));
  let off = 0;
  for (const c of chunks) {
    const part = c.subarray(0, all.length - off);
    all.set(part, off);
    off += part.length;
    if (off >= all.length) break;
  }
  return { text: new TextDecoder("utf-8", { fatal: false }).decode(all), bytes: size, truncated };
}

export interface Fetched {
  status: number;
  finalUrl: string;
  /** Every URL in the redirect chain, first to last. */
  chain: string[];
  headers: Headers;
  html: string;
  /** Bytes read (capped at maxBytes). */
  bytes: number;
  truncated: boolean;
  /** Time to response headers for the final hop, in ms. */
  ttfbMs: number;
  totalMs: number;
}

const DEFAULTS: Required<FetchOptions> = {
  timeoutMs: 10_000,
  maxRedirects: 5,
  maxBytes: 300_000,
  userAgent: "Mozilla/5.0 (compatible; LocalLeadBot/0.1; +https://locallead.app/bot)",
  method: "GET",
};

/** Load a URL, following redirects manually so every hop is safety-checked. */
export async function safeFetch(start: string, deps: WebDeps, opts: FetchOptions, signal: AbortSignal): Promise<Fetched> {
  const o = { ...DEFAULTS, ...opts };
  const t0 = Date.now();
  const chain: string[] = [];
  let url = start;
  for (let hop = 0; hop <= o.maxRedirects; hop++) {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Blocked(`Refused protocol ${u.protocol}`);
    await assertPublicHost(u.hostname, deps);
    chain.push(url);
    const hopStart = Date.now();
    const res = await deps.fetch(url, {
      method: o.method,
      redirect: "manual",
      signal: AbortSignal.any([signal, AbortSignal.timeout(o.timeoutMs)]),
      headers: { "user-agent": o.userAgent, accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "accept-encoding": "gzip, deflate, br" },
    });
    const ttfbMs = Date.now() - hopStart;
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      await res.body?.cancel().catch(() => undefined);
      url = new URL(loc, url).toString();
      continue;
    }
    const type = res.headers.get("content-type") ?? "";
    let body = { text: "", bytes: 0, truncated: false };
    if (o.method === "GET" && /html|text\/|xml|^$/.test(type)) body = await readLimited(res, o.maxBytes);
    else await res.body?.cancel().catch(() => undefined);
    return { status: res.status, finalUrl: url, chain, headers: res.headers, html: body.text, bytes: body.bytes, truncated: body.truncated, ttfbMs, totalMs: Date.now() - t0 };
  }
  throw new ToolError(`Too many redirects from ${start}`, false);
}

/** Errors that mean "nothing is there", not "try again". */
export function isDefinitiveNetworkError(err: unknown): boolean {
  const code = (err as { cause?: { code?: string }; code?: string }).cause?.code ?? (err as { code?: string }).code ?? "";
  return ["ECONNREFUSED", "ENOTFOUND", "EHOSTUNREACH", "ENETUNREACH", "CERT_HAS_EXPIRED", "ERR_TLS_CERT_ALTNAME_INVALID", "DEPTH_ZERO_SELF_SIGNED_CERT", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "SELF_SIGNED_CERT_IN_CHAIN", "ERR_SSL_WRONG_VERSION_NUMBER", "EPROTO"].includes(code);
}

export const isTimeout = (err: unknown) => (err as { name?: string }).name === "TimeoutError" || /timed? ?out/i.test(String((err as { message?: string }).message ?? ""));
