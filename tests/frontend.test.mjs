import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
const rootRedirect = await readFile(new URL("../index.html", import.meta.url), "utf8");
const rootCleanupWorker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
const serviceWorker = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
const avatar3d = await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
const productionHtml = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const productionApp = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
const productionStyles = await readFile(new URL("../public/styles.css", import.meta.url), "utf8");
const productionAvatar = await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
const productionServiceWorker = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
const departmentOverview = await readFile(new URL("../public/department-overview.js", import.meta.url), "utf8");
const missionControl = await readFile(new URL("../public/agents.js", import.meta.url), "utf8");
const missionHtml = await readFile(new URL("../public/agents.html", import.meta.url), "utf8");
const manifest = JSON.parse(await readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));

test("canonical external frontend scripts are valid JavaScript", () => {
  for (const [index, source] of [productionApp, productionAvatar, departmentOverview, missionControl].entries()) {
    assert.doesNotThrow(() => new Function(source), `frontend script ${index + 1} must parse`);
  }
});

test("PWA manifest is valid and declares the expected app identity", async () => {
  assert.equal(manifest.name, "J.A.R.V.I.S. Mobile");
  assert.equal(manifest.short_name, "J.A.R.V.I.S.");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.start_url);
  assert.ok(manifest.icons?.length);
  for (const icon of manifest.icons) {
    assert.ok(icon.src);
    await readFile(new URL(`../public/${icon.src.replace(/^\.\//, "")}`, import.meta.url));
  }
});

test("service worker parses and uses a versioned cache", () => {
  assert.doesNotThrow(() => new Function(serviceWorker));
  assert.match(serviceWorker, /const CACHE=['"]jarvis-mobile-v\d+['"]/);
});

test("browser exchanges the one-time private key for a trusted HttpOnly device session", () => {
  assert.doesNotMatch(html, /localStorage\\.setItem\\(\\s*['"]jarvis_access_key/);
  assert.match(html, /\/session\/create/);
  assert.match(html, /\/session\/status/);
  assert.match(html, /sessionStorage\\.removeItem\\("jarvis_access_key_session"\\)/);
  assert.match(html, /Dispositivo confiável/);
});

test("Worker enforces the configured origin and private bearer key", () => {
  assert.match(worker, /!ALLOWED_ORIGINS\.has\(origin\)/);
  assert.match(worker, /accessModeConfigured/);
  assert.match(worker, /verifyCloudflareAccessJwt/);
  assert.match(worker, /legacyAuthorized = !accessModeConfigured/);
});


test("frontend supports explicit, bounded user-controlled long-term memories", () => {
  assert.match(html, /lembre que|memorize que|guarde que/i);
  assert.match(html, /facts\.items\.slice\(-50\)/);
  assert.match(html, /memory\.facts=/);
  assert.match(html, /o que você lembra|o que voce lembra/i);
  assert.match(html, /localStorage\.removeItem\('jarvis_facts'\)/);
});


test("memory counter includes explicit long-term facts as well as notes", () => {
  assert.match(html, /Array\.isArray\(facts\.items\)\?facts\.items\.length:0/);
  assert.match(html, /total=noteCount\+factCount/);
});


test("PWA cache and visual release are versioned", () => {
  assert.match(serviceWorker, /jarvis-mobile-v40/);
  assert.ok(html.includes("RELEASE 2.0"));
  assert.match(html, /O que você lembra/);
});

test("cinematic interface has a responsive command layout for desktop and iPhone", () => {
  assert.match(html, /grid-template-columns:minmax\(0,1fr\) minmax\(360px/);
  assert.match(html, /@media\(max-width:700px\)/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /\.voice-session \.hero/);
});

test("JARVIS uses one consistent voice profile instead of a distracting device voice picker", () => {
  assert.match(html, /Perfil vocal único J\.A\.R\.V\.I\.S\./);
  assert.doesNotMatch(html, /id="voiceChoice"|id="testBritishVoice"|id="testBrazilianVoice"/);
  assert.doesNotMatch(html, /jarvis_voice_choice/);
});

test("frontend explains one-time device setup and missing Portuguese TTS secret", () => {
  assert.match(html, /Voz neural pendente: falta DEEPGRAM_API_KEY/);
  assert.match(html, /Verificando sessão segura do dispositivo/);
  assert.match(html, /Primeira configuração/);
});
test("voice playback prefers protected Brazilian neural TTS and uses iOS-compatible audio playback", () => {
  assert.ok(html.includes("API_URL.replace('/chat','/speak')"));
  assert.ok(html.includes("'Authorization':'Bearer '+key"));
  assert.match(html, /language:'pt-BR'/);
  assert.match(html, /audioContext\.decodeAudioData/);
  assert.match(html, /source\.start\(0\)/);
  assert.match(html, /function unlockAudio\(\)/);
  assert.match(html, /Usando contingência local do iPhone/);
  assert.match(html, /id="voiceTranscript"/);
  assert.match(html, /syncVoiceTranscript\(\)/);
});


test("release 1.7 renders a procedural 3D face with WebGL and keeps the SVG fallback", () => {


  assert.match(html, /id="avatar3d"/);
  assert.match(html, /avatar3d\.js/);
  assert.match(avatar3d, /getContext\("webgl"/);
  assert.match(avatar3d, /gl\.drawElements\(gl\.TRIANGLES/);
  assert.match(avatar3d, /function features\(/);
  assert.doesNotThrow(() => new Function(avatar3d));
  assert.match(serviceWorker, /avatar3d\.js/);
});

test("release 1.5 includes an animated holographic face and immersive voice mode", () => {
  assert.match(html, /class="holo-face"/);
  assert.match(html, /class="core" id="core"/);
  assert.match(html, /\.core\.listening \.holo-face/);
  assert.match(html, /\.core\.speaking \.holo-face/);
  assert.match(html, /aria-label="Núcleo neural holográfico e reativo do J\.A\.R\.V\.I\.S."/);
  assert.match(html, /@keyframes faceFloat/);
  assert.match(html, /@keyframes faceScan/);
  assert.match(html, /id="voiceImmersive"/);
  assert.match(html, /id="voiceTalk"/);
  assert.match(html, /autoVoiceBeforeImmersive=true/);
  assert.match(html, /\$\(\x27mic\x27\)\.click\(\)/);
  assert.match(html, /voice-session/);
  assert.ok(html.includes("RELEASE 2.0"));
  assert.match(serviceWorker, /jarvis-mobile-v40/);
});


test("release 1.5 hologram includes lip sync, blink, and continuous voice session", () => {
  assert.match(html, /id="mouth"/);
  assert.match(html, /@keyframes lipSync/);
  assert.match(html, /@keyframes blink/);
  assert.match(html, /function scheduleVoiceCapture/);
  assert.match(html, /voiceSessionActive/);
  assert.match(html, /r\.continuous=true/);
  assert.match(html, /r\.interimResults=true/);
  assert.match(html, /pointermove/);
  assert.match(html, /--tilt-x/);
});


test("Income Studio exists and is linked from the main PWA", async () => {
  const income = await readFile(new URL("../public/income-studio.html", import.meta.url), "utf8");
  assert.match(html, /href="\.\/income-studio\.html"/);
  assert.match(income, /id="makeOffer"/);
  assert.match(income, /id="saveLead"/);
  assert.match(income, /id="exportData"/);
  assert.match(income, /localStorage/);
  assert.match(income, /Venda concluída/);
  const scripts = [...income.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new Function(scripts[0]));
});

test("Income Studio is cached and release is versioned", () => {
  assert.match(serviceWorker, /jarvis-mobile-v40/);
  assert.ok(serviceWorker.includes("income-studio.html"));
  assert.ok(html.includes("RELEASE 2.0"));
});

test("release 2.0 renders a reactive neural core for listening, thinking, and speaking", () => {
  assert.match(avatar3d, /function features\(time,state\)/);
  assert.match(avatar3d, /state==='listening'/);
  assert.match(avatar3d, /state==='thinking'/);
  assert.match(avatar3d, /state==='speaking'/);
  assert.match(avatar3d, /state=\['speaking','thinking','listening'\]/);
  assert.match(html, /@keyframes neuralScan/);
  assert.match(html, /@keyframes neuralOrbit/);
  assert.match(html, /@keyframes neuralVoice/);
  assert.match(html, /Núcleo neural holográfico e reativo/);
  assert.ok(html.includes("RELEASE 2.0"));
  assert.match(serviceWorker, /jarvis-mobile-v40/);
});


test("voice session keeps listening during neural playback and supports barge-in", () => {
  assert.match(html, /function interruptSpeechForBargeIn\(\)/);
  assert.match(html, /if\(!voiceSessionActive\|\|requestBusy\)return/);
  assert.match(html, /if\(core\.classList\.contains\('speaking'\)\)interruptSpeechForBargeIn\(\)/);
  assert.match(html, /if\(voiceSessionActive\)scheduleVoiceCapture\(500\)/);
});

test("authentication errors distinguish an unconfigured session from an unavailable AI core", () => {
  assert.match(html, /Autenticação do núcleo indisponível/);
  assert.match(html, /Chave da sessão recusada/);
});


test("Cloudflare production bundle uses the correct authentication mode", () => {
  assert.match(productionApp, /let accessMode=false/);
  assert.match(productionApp, /data\.accessAuthConfigured===true/);
  assert.match(productionApp, /workerOrigin/);
  assert.match(productionApp, /Authorization.*Bearer.*key/);
  assert.match(worker, /CF_ACCESS_OWNER_EMAIL\);/);
});

test("Cloudflare production voice mode supports barge-in and cinematic captions", () => {
  assert.match(productionApp, /interruptSpeechForBargeIn/);
  assert.match(productionApp, /r\.continuous=true/);
  assert.match(productionApp, /syncVoiceTranscript/);
  assert.match(productionHtml, /id="voiceTranscript"/);
  assert.match(productionStyles, /\.voice-session \.voice-line-user/);
  assert.match(productionStyles, /#mic,#speak,#autoVoice,#voiceTalk\{display:none!important\}/);
});

test("Cloudflare production hologram is head-only and refreshes the PWA cache", () => {
  assert.match(productionAvatar, /canvas\.hidden=true/);
  assert.doesNotMatch(productionHtml, /M180 385 L180 414/);
  assert.match(productionStyles, /#avatar3d\{display:block!important;opacity:0/);
  assert.match(productionStyles, /html\.webgl-avatar-ready #avatar3d\{opacity:1\}/);
  assert.match(productionServiceWorker, /jarvis-mobile-v40/);
});


test("production voice session keeps recognition available during speech and retries after requests", () => {
  assert.match(productionApp, /if\(voiceSessionActive\)scheduleVoiceCapture\(500\)/);
  assert.match(productionApp, /if\(requestBusy\|\|core\.classList\.contains\('thinking'\)\)\{scheduleVoiceCapture\(350\);return\}/);
  assert.match(productionApp, /if\(interim\.trim\(\)&&voiceSessionActive&&core\.classList\.contains\('speaking'\)\)\{touchVoiceSession\(\);interruptSpeechForBargeIn\(\)/);
  assert.match(productionApp, /if\(voiceSessionActive\)scheduleVoiceCapture\(500\);/);
  assert.match(productionStyles, /\.holo-face\{filter:grayscale\(1\)/);
  assert.match(productionServiceWorker, /jarvis-mobile-v40/);
});


test("home exposes one background-department overview and a single mission-control entry point", () => {
  assert.match(productionHtml, /EQUIPES EM SEGUNDO PLANO/);
  assert.match(productionHtml, /departmentOverview/);
  assert.match(departmentOverview, /\/departments\/status/);
  assert.match(productionHtml, /iPhone bloqueado/);
  assert.match(productionHtml, /href="\.\/agents\.html"/);
});

test("Mission Control creates persistent specialist missions and keeps department status visible", async () => {
  const mission = await readFile(new URL("../public/agents.html", import.meta.url), "utf8");
  assert.match(mission, /id="agentProfile"/);
  assert.match(mission, /Pesquisa de Mercado e Inteligência/);
  assert.match(mission, /id="missionList"/);
  assert.match(missionControl, /\/missions/);
  assert.match(missionControl, /\/departments\/tasks/);
  assert.match(missionControl, /\/departments\/status/);
  assert.match(missionControl, /quality-security/);
});

test("GitHub Pages root redirects to the one canonical PWA and retires the old root cache", () => {
  assert.match(rootRedirect, /\.\/public\//);
  assert.match(rootCleanupWorker, /self\.registration\.unregister/);
  assert.match(rootCleanupWorker, /jarvis-mobile-/);
});

test("Mission Control offers iOS PWA push opt-in and a pending approval inbox", () => {
  assert.match(missionHtml, /id="enableNotifications"/);
  assert.match(missionHtml, /id="approvalList"/);
  assert.match(missionControl, /Notification\.requestPermission/);
  assert.match(missionControl, /pushManager\.subscribe/);
  assert.match(missionControl, /\/notifications\/subscribe/);
  assert.match(missionControl, /\/approvals\/decision/);
  assert.match(productionServiceWorker, /addEventListener\("push"/);
  assert.match(productionServiceWorker, /notificationclick/);
});

test("cinematic presence v3 assets are linked and cached", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const sw = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../public/experience-v3.css", import.meta.url), "utf8");
  const captions = await readFile(new URL("../public/presence-captions.js", import.meta.url), "utf8");
  const icon = await readFile(new URL("../public/icon.svg", import.meta.url), "utf8");
  assert.ok(html.includes("experience-v3.css"));
  assert.ok(html.includes("presence-captions.js"));
  assert.ok(sw.includes("experience-v3.css"));
  assert.ok(sw.includes("presence-captions.js"));
  assert.ok(css.includes("jarvisWordIn"));
  assert.ok(captions.includes("MutationObserver"));
  assert.ok(icon.includes("<svg"));
});


test("canonical Worker origin is selected automatically when opening from GitHub Pages", () => {
  assert.match(productionApp, /if\(location\.hostname==="felipepassos018-maker\.github\.io"\)\{location\.replace\("https:\/\/jarvis-core-api\.felipepassos018\.workers\.dev\/"\)/);
});

test("word captions tokenize normal whitespace and load in the main interface", async () => {
  const captions = await readFile(new URL("../public/presence-captions.js", import.meta.url), "utf8");
  assert.match(captions, /source\.match\(\/\\S\+\\s\*\/gu\)/);
  assert.match(productionHtml, /presence-captions\.js/);
});

test("cinematic hero grid reserves a dedicated row for the primary voice action", async () => {
  const cinematic = await readFile(new URL("../public/experience-v3.css", import.meta.url), "utf8");
  assert.match(cinematic, /grid-template-rows:auto minmax\(300px,1fr\) auto auto auto auto/);
  assert.match(cinematic, /grid-template-rows:auto minmax\(250px,1fr\) auto auto auto auto/);
});


test("voice-first home keeps the conversation as the default and relegates controls", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../public/experience-v3.css", import.meta.url), "utf8");
  const styles = await readFile(new URL("../public/styles.css", import.meta.url), "utf8");
  assert.match(html, /id="voiceImmersive"/);
  assert.match(html, /id="secondaryToggle"/);
  assert.match(html, /id="presenceTab"/);
  assert.match(app, /secondaryToggle\?\.addEventListener/);
  assert.match(css, /\.shell:not\(\.secondary-open\)>\.panel/);
  assert.match(styles, /html\.webgl-avatar-ready #avatar3d/);
});


test("trusted-device onboarding does not persist the master key and uses the HttpOnly session", async () => {
  const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(app, /deviceSessionActive=false/);
  assert.match(app, /\/session\/create/);
  assert.match(app, /\/session\/status/);
  assert.match(app, /sessionStorage\.removeItem\("jarvis_access_key_session"\)/);
  assert.match(app, /Dispositivo confiável/);
  assert.match(worker, /HttpOnly; SameSite=Strict/);
  assert.match(worker, /jarvis_device_sessions/);
  assert.match(worker, /DEVICE_SESSION_TTL_SECONDS = 30 \* 24 \* 60 \* 60/);
  assert.match(html, /usada uma única vez neste dispositivo/);
});
