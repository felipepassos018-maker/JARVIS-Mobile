import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const inlineScripts = [];
let cursor = 0;
while (true) {
  const open = html.indexOf("<script", cursor);
  if (open < 0) break;
  const start = html.indexOf(">", open) + 1;
  const end = html.indexOf("</script>", start);
  if (start <= 0 || end < 0) break;
  const source = html.slice(start, end);
  if (source.trim()) inlineScripts.push(source);
  cursor = end + 9;
}

test("JARVIS inline browser script parses without syntax errors", () => {
  assert.ok(inlineScripts.length > 0, "expected at least one inline script");
  for (const source of inlineScripts) new vm.Script(source);
});

test("JARVIS opens in neural presence mode and keeps chat in a separate tab", () => {
  assert.match(html, /id="presenceTab"[^>]*aria-pressed="true"/);
  assert.match(html, /id="chatTab"[^>]*aria-pressed="false"/);
  assert.match(html, /\.shell>\.panel\{display:none\}/);
  assert.match(html, /shell\.chat-open>\.panel\{display:block\}/);
});

test("JARVIS keeps the access key only for the current browser tab session", () => {
  assert.match(html, /sessionStorage\.getItem\("jarvis_access_key_session"\)/);
  assert.match(html, /sessionStorage\.setItem\("jarvis_access_key_session",key\)/);
  assert.doesNotMatch(html, /localStorage\.setItem\(["']jarvis_access_key/);
});

test("voice session exit clears capture timers, stops tracks, and handles backgrounding", () => {
  assert.match(html, /function endVoiceSession\(\)/);
  assert.match(html, /clearTimeout\(recognitionRestartTimer\)/);
  assert.match(html, /clearTimeout\(recordingTimeout\)/);
  assert.match(html, /stopMicrophoneStream\(\)/);
  assert.match(html, /document\.addEventListener\('visibilitychange'/);
  assert.match(html, /window\.addEventListener\('pagehide'/);
});

test("Cloudflare-hosted JARVIS frontend parses and uses same-origin APIs without a typed bearer key", async () => {
  const hostedHtml = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const scripts = [];
  let cursor = 0;
  while (true) {
    const open = hostedHtml.indexOf("<script", cursor);
    if (open < 0) break;
    const start = hostedHtml.indexOf(">", open) + 1;
    const end = hostedHtml.indexOf("</script>", start);
    if (start <= 0 || end < 0) break;
    const source = hostedHtml.slice(start, end);
    if (source.trim()) scripts.push(source);
    cursor = end + 9;
  }
  assert.ok(scripts.length > 0);
  for (const script of scripts) new vm.Script(script);
  assert.match(hostedHtml, /const API_URL=location\.origin\+"\/chat"/);
  assert.match(hostedHtml, /const accessMode=location\.hostname==="jarvis-core-api\.felipepassos018\.workers\.dev"/);
  assert.match(hostedHtml, /keyInput\.closest\("\.secure-settings"\)\?\.remove\(\)/);
});

test("service worker never caches private API or memory responses", async () => {
  const sw = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(sw, /url\.pathname === '\/memory' \|\| url\.pathname\.startsWith\('\/memory\/'\)/);
  assert.match(sw, /if \(request\.mode !== 'navigate' && !staticPaths\.has\(url\.pathname\)\) return/);
  assert.match(sw, /jarvis-mobile-v26/);
});
