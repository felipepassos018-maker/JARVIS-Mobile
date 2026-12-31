import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AGENT_PROFILES, agentCapabilityAllowed } from "../cloudflare/agent-registry.js";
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
    "http://100.64.0.1/",
    "http://100.127.255.254/",
    "http://198.18.0.1/",
    "http://192.0.0.8/",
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


test("all specialist profiles expose only the bounded public research capability", () => {
  for (const [id, profile] of Object.entries(AGENT_PROFILES)) {
    assert.deepEqual(profile.tools, ["public_web_search"], id);
    assert.equal(agentCapabilityAllowed(id, "public_web_search"), true);
    assert.equal(agentCapabilityAllowed(id, "send_message"), false);
  }
});

test("agent and revenue department runtimes attach public evidence without outbound actions", async () => {
  const agentRuntime = await readFile(new URL("../cloudflare/agent-runtime.js", import.meta.url), "utf8");
  const departmentRuntime = await readFile(new URL("../cloudflare/department-runtime.js", import.meta.url), "utf8");
  assert.match(agentRuntime, /searchPublicWeb/);
  assert.match(agentRuntime, /PESQUISA PÚBLICA READ-ONLY/);
  assert.match(departmentRuntime, /searchPublicWeb/);
  assert.match(departmentRuntime, /PESQUISA PÚBLICA READ-ONLY/);
  assert.match(departmentRuntime, /não envie mensagens, candidaturas ou propostas/i);
});


test("public research fetches are bounded and do not forward credentials or redirects blindly", async () => {
  const source = await readFile(new URL("../cloudflare/public-research.js", import.meta.url), "utf8");
  assert.match(source, /function fetchTextWithTimeout/);
  assert.match(source, /credentials: "omit"/);
  assert.match(source, /referrerPolicy: "no-referrer"/);
  assert.match(source, /redirect: "manual"/);
  assert.match(source, /reader\.cancel\("response exceeded research size limit"\)/);
  assert.match(source, /MAX_SEARCH_BYTES = 180000/);
  assert.match(source, /MAX_PAGE_BYTES = 100000/);
  assert.match(source, /if \(!isPublicHttpUrl\(redirected\)\) return ""/);
});
