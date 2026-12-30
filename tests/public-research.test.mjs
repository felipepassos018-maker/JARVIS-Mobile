import test from "node:test";
import assert from "node:assert/strict";
import { isPublicHttpUrl, parseSearchResults } from "../cloudflare/public-research.js";

test("public research gateway accepts public HTTP(S) pages", () => {
  assert.equal(isPublicHttpUrl("https://example.com/article"), true);
  assert.equal(isPublicHttpUrl("http://public.example.org"), true);
});

test("public research gateway rejects local, private, credentialed and non-HTTP URLs", () => {
  for (const url of [
    "javascript:alert(1)",
    "file:///etc/passwd",
    "http://localhost/admin",
    "http://service.local/private",
    "http://127.0.0.1/",
    "http://10.0.0.8/",
    "http://192.168.1.5/",
    "http://172.20.0.4/",
    "http://169.254.169.254/latest/meta-data/",
    "https://user:pass@example.com/"
  ]) assert.equal(isPublicHttpUrl(url), false, url);
});

test("public research parser extracts only safe result links and strips markup", () => {
  const html = `
    <div class="result">
      <a rel="nofollow" class="result__a" href="https://example.com/research">Example <b>Research</b></a>
      <a class="result__snippet">A useful public summary.</a>
    </div>
    <div class="result">
      <a class="result__a" href="http://127.0.0.1/private">Local target</a>
    </div>`;
  const results = parseSearchResults(html, 5);
  assert.equal(results.length, 1);
  assert.equal(results[0].title, "Example Research");
  assert.equal(results[0].url, "https://example.com/research");
  assert.match(results[0].snippet, /A useful public summary/);
});

test("public research parser respects a bounded result count", () => {
  const html = Array.from({ length: 4 }, (_, i) =>
    `<a class="result__a" href="https://example${i}.com/">Result ${i}</a>`).join("");
  assert.equal(parseSearchResults(html, 2).length, 2);
});
