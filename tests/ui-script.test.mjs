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
