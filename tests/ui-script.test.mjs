import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
const inlineScripts = [];
const externalScripts = await Promise.all(["app.js","department-overview.js","agents.js"].map(path => readFile(new URL("../public/" + path, import.meta.url), "utf8")));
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
  for (const source of [...inlineScripts, ...externalScripts]) new vm.Script(source);
});

test("JARVIS opens in neural presence mode and keeps chat in a separate tab", () => {
  assert.match(html, /id="presenceTab"[^>]*aria-pressed="true"/);
  assert.match(html, /id="chatTab"[^>]*aria-pressed="false"/);
  assert.match(html, /\.shell>\.panel\{display:none\}/);
  assert.match(html, /shell\.chat-open>\.panel\{display:block\}/);
});

test("JARVIS exchanges the master key once and relies on an HttpOnly trusted-device session", async () => {
  const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
  assert.match(html, /sessionStorage\.removeItem\("jarvis_access_key_session"\)/);
  assert.doesNotMatch(html, /sessionStorage\.setItem\("jarvis_access_key_session",key\)/);
  assert.match(html, /\/session\/create/);
  assert.match(worker, /HttpOnly; SameSite=Strict/);
  assert.match(worker, /DEVICE_SESSION_TTL_SECONDS = 30 \* 24 \* 60 \* 60/);
});

test("voice session exit clears capture timers, stops tracks, and handles backgrounding", () => {
  assert.match(html, /function endVoiceSession\(/);
  assert.match(html, /clearTimeout\(recognitionRestartTimer\)/);
  assert.match(html, /clearTimeout\(recordingTimeout\)/);
  assert.match(html, /stopMicrophoneStream\(\)/);
  assert.match(html, /document\.addEventListener\('visibilitychange'/);
  assert.match(html, /window\.addEventListener\('pagehide'/);
});

test("Cloudflare-hosted JARVIS detects Access from health and keeps legacy auth when Access is off", async () => {
  const hostedHtml = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const appJs = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  assert.match(hostedHtml, /departmentOverview/);
  assert.match(hostedHtml, /<script src="\.\/department-overview\.js" defer><\/script>/);
  assert.doesNotMatch(hostedHtml, /<script>\s*\(/i);
  assert.match(hostedHtml, /<script src="\.\/app\.js" defer><\/script>/);
  assert.doesNotThrow(() => new vm.Script(appJs));
  assert.ok(appJs.includes('const API_URL="https://jarvis-core-api.felipepassos018.workers.dev/chat"'));
  assert.match(appJs, /let accessMode=false/);
  assert.match(appJs, /data\.accessAuthConfigured===true/);
  assert.match(appJs, /Authorization.*Bearer.*key/);
  assert.match(appJs, /keyInput\.closest\("\.secure-settings"\)\?\.remove\(\)/);
});

test("service worker never caches private API or memory responses", async () => {
  const sw = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(sw, /url\.pathname === '\/memory' \|\| url\.pathname\.startsWith\('\/memory\/'\)/);
  assert.match(sw, /if \(request\.mode !== 'navigate' && !staticPaths\.has\(url\.pathname\)\) return/);
  assert.match(sw, /jarvis-mobile-v41/);
});

test("voice presence starts automatically, unlocks audio on first interaction, and avoids a manual start button", async () => {
  const appJs = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  const index = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(appJs, /checkCoreHealth\(\)\.finally\(\(\)=>\{[^}]*activateVoiceExperience\(\)/);
  assert.match(appJs, /function activateVoiceExperience\(\)/);
  assert.match(appJs, /document\.addEventListener\('pointerdown',unlockOnFirstInteraction,true\)/);
  assert.match(appJs, /speechSynthesis\.resume\(\)/);
  assert.match(appJs, /voiceStartNeedsGesture/);
  assert.match(appJs, /catch\(error\)\{startRecorderCapture\(\)\}/);
  assert.match(index, /id="voicePresenceStatus"/);
  assert.match(index, /id="voiceImmersive" style="display:none"/);
  assert.match(appJs, /async function voiceFetch\(/);
  assert.match(appJs, /document\.addEventListener\('freeze'/);
  assert.match(appJs, /window\.addEventListener\('beforeunload'/);
});

test("Deepgram integration uses the Brazilian male Flux voice and offers explicit zero-retention mode", async () => {
  const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
  assert.match(worker, /flux-renato-pt/);
  assert.match(worker, /speed=0\.95&expressivity=-1/);
  assert.match(worker, /mip_opt_out=true/);
  assert.match(worker, /DEEPGRAM_ZERO_RETENTION/);
  assert.match(worker, /api\.us\.deepgram\.com\/v1\/listen/);
  assert.match(worker, /api\.us\.deepgram\.com\/v2\/speak/);
  assert.match(worker, /CF_ACCESS_OWNER_EMAIL/);
});

test("cinematic captions preserve accessible text while animating words", async () => {
  const source = await readFile(new URL("../public/presence-captions.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../public/experience-v3.css", import.meta.url), "utf8");
  assert.match(source, /aria-label/);
  assert.match(source, /aria-hidden/);
  assert.match(source, /MutationObserver/);
  assert.match(css, /prefers-reduced-motion/);
});


test("cinematic WebGL holographic head is enabled with SVG fallback retained for unsupported devices", async () => {
  const avatar = await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  const sw = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(avatar, /getContext\("webgl"/);
  assert.match(avatar, /canvas\.hidden=false/);
  assert.match(avatar, /fallback\.style\.opacity='0'/);
  assert.doesNotMatch(avatar, /if\(!canvas\)return;canvas\.hidden=true;if\(fallback\)fallback\.style\.opacity="1";return;/);
  assert.match(sw, /jarvis-mobile-v41/);
});


test("WebGL presence includes facial contours and expression-reactive mouth geometry", async () => {
  const avatar = await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(avatar, /Hairline and forehead contour/);
  assert.match(avatar, /Brow, eyelid, iris and pupil geometry/);
  assert.match(avatar, /Mouth contour reacts to real speaking state/);
  assert.match(avatar, /if\(speaking\)/);
  assert.match(avatar, /Fine listening\/thinking accents orbit the temples only/);
});


test("WebGL head mesh is sculpted with facial depth instead of a plain ellipsoid", async () => {
  const avatar = await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(avatar, /const gauss=/);
  assert.match(avatar, /\.105\*gauss\(x,y,0,\.015/);
  assert.match(avatar, /\.135\*gauss\(x,y,0,-\.16/);
  assert.match(avatar, /\.052\*gauss\(x,y,-\.32/);
  assert.match(avatar, /\.035\*gauss\(x,y,-\.245/);
  assert.match(avatar, /function zAt\(x,y\)/);
});

test("voice presence phrase is recognized locally without treating speech transcription as biometric authentication", async () => {
  const appJs = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  assert.match(appJs, /function isJarvisPresencePhrase\(/);
  assert.match(appJs, /J\.A\.R\.V\.I\.S\. • COMANDO DE PRESENÇA RECONHECIDO/);
  assert.match(appJs, /if\(isJarvisPresencePhrase\(transcript\.trim\(\)\)\)acknowledgePresencePhrase\(\)/);
  assert.doesNotMatch(appJs, /isJarvisPresencePhrase\([^)]*\).*deviceSessionActive\s*=/s);
});
