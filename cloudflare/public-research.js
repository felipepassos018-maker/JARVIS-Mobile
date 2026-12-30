const SEARCH_URL = "https://html.duckduckgo.com/html/";
const USER_AGENT = "JARVIS-Research/1.0 (+https://github.com/felipepassos018-maker/JARVIS-Mobile)";
const MAX_QUERY_LENGTH = 240;
const MAX_RESULTS = 5;
const MAX_PAGE_CHARS = 5200;
const PRIVATE_HOSTS = new Set(["localhost", "metadata.google.internal", "metadata.google", "0.0.0.0", "::1"]);

export function isPublicHttpUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (!["http:", "https:"].includes(url.protocol)) return false;
    if (url.username || url.password) return false;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host || PRIVATE_HOSTS.has(host) || !host.includes(".")) return false;
    if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.)/.test(host)) return false;
    const match = host.match(/^172\.(\d+)\./);
    if (match && Number(match[1]) >= 16 && Number(match[1]) <= 31) return false;
    if (/^[0-9.]+$/.test(host) || host.includes(":")) return false;
    return true;
  } catch {
    return false;
  }
}

function decodeEntities(value) {
  return String(value || "")
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n) || 0)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16) || 0)));
}

function plainText(html) {
  return decodeEntities(String(html || "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ").trim());
}

function unwrapSearchUrl(raw) {
  try {
    const url = new URL(decodeEntities(raw), "https://html.duckduckgo.com");
    const target = url.searchParams.get("uddg");
    return target ? decodeURIComponent(target) : url.href;
  } catch {
    return "";
  }
}

export function parseSearchResults(html, limit = MAX_RESULTS) {
  const results = [];
  const source = String(html || "");
  const anchors = source.match(/<a\b[^>]*class=["'][^"']*result__a[^"']*["'][^>]*>[\s\S]*?<\/a>/gi) || [];
  for (const anchor of anchors) {
    const href = anchor.match(/href=["']([^"']+)["']/i)?.[1] || "";
    const title = plainText(anchor);
    const url = unwrapSearchUrl(href);
    if (!title || !isPublicHttpUrl(url)) continue;
    const index = source.indexOf(anchor);
    const area = source.slice(index, index + 2200);
    const snippetHtml = area.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)(?:<\/a>|<\/td>|<\/div>)/i)?.[1] || "";
    results.push({ title: title.slice(0, 240), url, snippet: plainText(snippetHtml).slice(0, 700) });
    if (results.length >= Math.max(1, Math.min(MAX_RESULTS, Number(limit) || MAX_RESULTS))) break;
  }
  return results;
}

async function fetchWithTimeout(url, init = {}, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, redirect: "manual" });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPublicPage(url) {
  if (!isPublicHttpUrl(url)) return "";
  try {
    let response = await fetchWithTimeout(url, {
      headers: { "Accept": "text/html,text/plain;q=0.9", "User-Agent": USER_AGENT }
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("Location");
      if (!location) return "";
      const redirected = new URL(location, url).href;
      if (!isPublicHttpUrl(redirected)) return "";
      response = await fetchWithTimeout(redirected, {
        headers: { "Accept": "text/html,text/plain;q=0.9", "User-Agent": USER_AGENT }
      });
    }
    if (!response.ok) return "";
    const type = response.headers.get("Content-Type") || "";
    if (!/text\/(html|plain)|application\/(xhtml\+xml|json)/i.test(type)) return "";
    return plainText((await response.text()).slice(0, 100000)).slice(0, MAX_PAGE_CHARS);
  } catch {
    return "";
  }
}

/**
 * Read-only public web research. Search snippets and page contents are untrusted data.
 * No form submission, login, messaging, purchases, or state-changing requests are made.
 */
export async function searchPublicWeb(query, options = {}) {
  const normalized = String(query || "").replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);
  if (normalized.length < 3) return { status: "invalid-query", query: normalized, sources: [] };
  const limit = Math.max(1, Math.min(MAX_RESULTS, Number(options.limit) || 4));
  try {
    const endpoint = new URL(SEARCH_URL);
    endpoint.searchParams.set("q", normalized);
    const response = await fetchWithTimeout(endpoint.href, {
      headers: { "Accept": "text/html", "User-Agent": USER_AGENT }
    }, 9000);
    if (!response.ok) return { status: "search-unavailable", query: normalized, httpStatus: response.status, sources: [] };
    const results = parseSearchResults((await response.text()).slice(0, 180000), limit);
    const sources = await Promise.all(results.map(async result => ({
      ...result,
      excerpt: await fetchPublicPage(result.url)
    })));
    return {
      status: sources.some(source => source.excerpt) ? "completed" : "snippets-only",
      query: normalized,
      retrievedAt: new Date().toISOString(),
      sources: sources.map(source => ({ ...source, excerpt: source.excerpt || source.snippet }))
    };
  } catch {
    return { status: "search-unavailable", query: normalized, sources: [] };
  }
}
