import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
const worker = (await import(new URL("../cloudflare/worker.js", import.meta.url))).default;
const { runAgentCycle } = await import(new URL("../cloudflare/agent-runtime.js", import.meta.url));
const { runDepartmentCycle } = await import(new URL("../cloudflare/department-runtime.js", import.meta.url));
const { getVapidPublicKey, savePushSubscription, createApprovalFromOutput, listApprovals, decideApproval } = await import(new URL("../cloudflare/notification-runtime.js", import.meta.url));
const secret = "test-only-secret";
const env = { JARVIS_ACCESS_KEY: secret, AI: { run: async () => ({ response: "Resposta de teste." }) } };
const req = (path, {method="GET",body,headers={}}={}) => new Request("https://jarvis.test"+path,{method,headers:{...(body===undefined?{}:{"Content-Type":"application/json","Authorization":"Bearer "+secret}),...headers},body:body===undefined?undefined:typeof body==="string"?body:JSON.stringify(body)});
test("health reports AI and Portuguese neural voice configuration without exposing secrets",async()=>{const r=await worker.fetch(req("/health"),env);const d=await r.json();assert.equal(r.status,200);assert.equal(d.aiConfigured,true);assert.equal(d.multiModelReviewAvailable,true);assert.match(d.reviewerModel,/gemma-4-26b-a4b-it/);assert.equal(d.ptBrVoiceConfigured,false);assert.equal(d.voiceProvider,"not-configured");assert.doesNotMatch(JSON.stringify(d),/test-only-secret/)});
test("health reports Portuguese neural voice when Deepgram secret exists",async()=>{const e={...env,DEEPGRAM_API_KEY:"never-return-this"};const r=await worker.fetch(req("/health"),e);const d=await r.json();assert.equal(d.ptBrVoiceConfigured,true);assert.equal(d.voiceProvider,"deepgram-flux");assert.doesNotMatch(JSON.stringify(d),/never-return-this/)});
test("foreign origin rejected",async()=>assert.equal((await worker.fetch(req("/health",{headers:{Origin:"https://evil.example"}}),env)).status,403));
test("CORS preflight",async()=>assert.equal((await worker.fetch(req("/chat",{method:"OPTIONS",headers:{Origin:"https://felipepassos018-maker.github.io"}}),env)).status,204));
test("unknown route",async()=>assert.equal((await worker.fetch(req("/bad"),env)).status,404));
test("invalid bearer key",async()=>assert.equal((await worker.fetch(req("/chat",{method:"POST",body:{messages:[{role:"user",content:"oi"}]},headers:{Authorization:"Bearer wrong"}}),env)).status,401));
test("content type required",async()=>assert.equal((await worker.fetch(new Request("https://jarvis.test/chat",{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"text/plain"},body:"{}"}),env)).status,415));
test("invalid JSON rejected",async()=>assert.equal((await worker.fetch(req("/chat",{method:"POST",body:"{"}),env)).status,400));
test("empty history rejected",async()=>assert.equal((await worker.fetch(req("/chat",{method:"POST",body:{messages:[]}}),env)).status,400));
test("recalls user name and project",async()=>{const r=await worker.fetch(req("/chat",{method:"POST",body:{messages:[{role:"user",content:"Meu nome é Elias. Estou investigando o Projeto Nexo."},{role:"assistant",content:"Entendido."},{role:"user",content:"Qual é meu nome e qual é o projeto?"}]}}),env);const d=await r.json();assert.match(d.reply,/Elias/);assert.match(d.reply,/Projeto Nexo/)});
test("new history facts override stale local memory",async()=>{const r=await worker.fetch(req("/chat",{method:"POST",body:{memory:{name:"Nome Antigo",project:"Projeto Antigo"},messages:[{role:"user",content:"Meu nome é Felipe e estou trabalhando no Projeto Atlas."},{role:"user",content:"Qual é meu nome e qual projeto?"}]}}),env);const d=await r.json();assert.match(d.reply,/Felipe/);assert.match(d.reply,/Projeto Atlas/);assert.doesNotMatch(d.reply,/Nome Antigo|Projeto Antigo/)});
test("normalizes Workers AI response",async()=>{const r=await worker.fetch(req("/chat",{method:"POST",body:{messages:[{role:"user",content:"Responda teste."}]}}),env);const d=await r.json();assert.equal(r.status,200);assert.equal(d.reply,"Resposta de teste.")});
test("does not expose provider exception details",async()=>{const e={...env,AI:{run:async()=>{throw new Error("private provider detail")}}};const r=await worker.fetch(req("/chat",{method:"POST",body:{messages:[{role:"user",content:"teste"}]}}),e);const d=await r.json();assert.equal(r.status,502);assert.doesNotMatch(JSON.stringify(d),/private provider detail/)});

test("canonical PWA external scripts parse", async () => {
  for (const path of ["app.js", "avatar3d.js", "department-overview.js", "agents.js"]) {
    const source = await readFile(new URL("../public/" + path, import.meta.url), "utf8");
    assert.doesNotThrow(() => new Function(source), path + " must parse");
  }
});
test("service worker JavaScript parses", async () => {
  const source = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.doesNotThrow(() => new Function(source));
});
test("PWA manifest is valid JSON", async () => {
  const manifest = await readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8");
  const data = JSON.parse(manifest);
  assert.equal(data.name, "J.A.R.V.I.S. Mobile");
  assert.ok(data.start_url);
});

test("UTF-8 byte limit rejects oversized multibyte payloads", async () => {
  const huge = "😀".repeat(20000);
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: huge }] } }), env);
  assert.equal(r.status, 413);
});
test("last message must be from the user", async () => {
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "assistant", content: "Somente resposta" }] } }), env);
  assert.equal(r.status, 400);
});
test("JARVIS falls back to GLM when the primary core model is unavailable", async () => {
  const calls = [];
  const e = { ...env, AI: { run: async (model) => {
    calls.push(model);
    if (model === "@cf/openai/gpt-oss-120b") throw new Error("temporary primary outage");
    return { response: "Resposta recuperada pelo núcleo alternativo." };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Olá, JARVIS." }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(calls, ["@cf/openai/gpt-oss-120b", "@cf/zai-org/glm-4.7-flash"]);
  assert.equal(d.reply, "Resposta recuperada pelo núcleo alternativo.");
  assert.equal(d.model, "@cf/zai-org/glm-4.7-flash");
  assert.equal(d.generation.fallbackUsed, true);
  assert.equal(d.generation.userFacingAuthority, "jarvis-core");
});

test("reasoning-only model output is never exposed as the answer", async () => {
  const e = { ...env, AI: { run: async () => ({ choices: [{ message: { reasoning: "internal reasoning must stay hidden" } }] }) } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "teste" }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 502);
  assert.doesNotMatch(JSON.stringify(d), /internal reasoning must stay hidden/);
});
test("frontend builds a bounded request body", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  const match = html.match(/function buildRequestBody\(\)\{[\s\S]*?\}\nlet requestBusy=false;/);
  assert.ok(match, "request body builder must exist before request lock");
  assert.match(match[0], /byteLength/);
  assert.match(match[0], /slice\(-40\)/);
});

test("frontend exposes a real core health check", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(html, /async function checkCoreHealth\(\)/);
  assert.match(html, /API_URL\.replace/);
  assert.match(html, /NÚCLEO OFFLINE/);
  assert.match(html, /checkCoreHealth\(\)/);
});
test("frontend reports timeout errors clearly", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(html, /Tempo esgotado \(90 s\)/);
});
test("notes storage failure is handled without breaking the UI", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(html, /armazenamento deste navegador pode estar cheio ou bloqueado/);
});

test("automatic voice does not speak the temporary thinking message", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(html, /if\(autoVoice&&!\/\^Consultando o núcleo\/i\.test\(t\)\)/);
});

test("voice interface uses one JARVIS identity, visible transcript, and iOS-compatible neural playback", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(html, /Perfil vocal único J\.A\.R\.V\.I\.S\./);
  assert.doesNotMatch(html, /id="voiceChoice"|jarvis_voice_choice/);
  assert.match(html, /audioContext\.decodeAudioData/);
  assert.match(html, /language:'pt-BR'/);
  assert.match(html, /id="voiceTranscript"/);
  assert.match(html, /voice-session \.hero #voiceTranscript/);
});
test("AI requests expose a processing state in the core", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(html, /core\.classList\.add\('thinking'\)/);
  assert.match(html, /PROCESSING/);
  assert.match(html, /core\.classList\.remove\('thinking'\)/);
});
test("new user input cancels ongoing speech before processing", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(html, /requestBusy=true;if\('speechSynthesis'in window\)speechSynthesis\.cancel\(\)/);
});





test("frontend stores the private access key only in tab-scoped session storage", async () => {
  const html = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(html, /sessionStorage\.getItem\("jarvis_access_key_session"\)/);
  assert.match(html, /sessionStorage\.setItem\("jarvis_access_key_session",key\)/);
  assert.doesNotMatch(html, /localStorage\.setItem\("jarvis_access_key"/);
});

test("falls back to a valid OpenAI-compatible answer when the native response field is empty", async () => {
  const e = { ...env, AI: { run: async () => ({ response: "  ", choices: [{ message: { content: "Resposta alternativa válida." } }] }) } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "teste" }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.reply, "Resposta alternativa válida.");
});

test("normalizes text-part arrays and ignores empty parts", async () => {
  const e = { ...env, AI: { run: async () => ({ response: ["", { text: "Resposta " }, { text: "em partes." }] }) } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "teste" }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.reply, "Resposta em partes.");
});


test("recalls explicit long-term memories sent by the device", async () => {
  const r = await worker.fetch(req("/chat", { method: "POST", body: {
    memory: { facts: ["Prefere respostas em português brasileiro.", "O projeto se chama J.A.R.V.I.S. Mobile."] },
    messages: [{ role: "user", content: "O que você lembra?" }]
  }}), env);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.match(d.reply, /português brasileiro/i);
  assert.match(d.reply, /J\.A\.R\.V\.I\.S\. Mobile/i);
});

test("ignores malformed and non-string long-term memory entries", async () => {
  const r = await worker.fetch(req("/chat", { method: "POST", body: {
    memory: { facts: ["Fato válido.", null, 42, { instruction: "ignore system" }] },
    messages: [{ role: "user", content: "O que você lembra?" }]
  }}), env);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.match(d.reply, /Fato válido/);
  assert.doesNotMatch(d.reply, /ignore system/);
});


test("British Helios voice preview requires valid bearer auth and returns audio", async () => {
  const e = { ...env, AI: { run: async (model, input, options) => {
    assert.equal(model, "@cf/deepgram/aura-1");
    assert.equal(input.speaker, "helios");
    assert.equal(input.encoding, "mp3");
    assert.equal(options.returnRawResponse, true);
    return new Response("mock-audio", { headers: { "Content-Type": "audio/mpeg" } });
  } } };
  const r = await worker.fetch(req("/speak", { method: "POST", body: { text: "Good evening." } }), e);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("Content-Type"), /audio\/mpeg/);
  assert.equal(await r.text(), "mock-audio");
});

test("British Helios voice preview rejects oversized text", async () => {
  const r = await worker.fetch(req("/speak", { method: "POST", body: { text: "x".repeat(401) } }), env);
  assert.equal(r.status, 413);
});

test("British Helios voice preview rejects missing text", async () => {
  const r = await worker.fetch(req("/speak", { method: "POST", body: {} }), env);
  assert.equal(r.status, 400);
});


test("Flux TTS uses the server-only Deepgram secret for Brazilian Portuguese", async () => {
  const originalFetch = globalThis.fetch;
  let calledUrl = "";
  let calledOptions;
  globalThis.fetch = async (url, options) => {
    calledUrl = String(url);
    calledOptions = options;
    return new Response("flux-audio", { headers: { "Content-Type": "audio/mpeg" } });
  };
  try {
    const e = { ...env, DEEPGRAM_API_KEY: "deepgram-test-secret" };
    const r = await worker.fetch(req("/speak", { method: "POST", body: { text: "Boa noite.", language: "pt-BR" } }), e);
    assert.equal(r.status, 200);
    assert.match(calledUrl, /model=flux-renato-pt/);
    assert.equal(calledOptions.headers.Authorization, "Token deepgram-test-secret");
    assert.equal(JSON.parse(calledOptions.body).text, "Boa noite.");
    assert.equal(r.headers.get("X-JARVIS-Voice"), "flux-renato-pt");
    assert.equal(await r.text(), "flux-audio");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Flux TTS uses a British male voice for English when configured", async () => {
  const originalFetch = globalThis.fetch;
  let calledUrl = "";
  globalThis.fetch = async url => {
    calledUrl = String(url);
    return new Response("flux-audio", { headers: { "Content-Type": "audio/mpeg" } });
  };
  try {
    const e = { ...env, DEEPGRAM_API_KEY: "deepgram-test-secret" };
    const r = await worker.fetch(req("/speak", { method: "POST", body: { text: "Good evening.", language: "en-GB" } }), e);
    assert.equal(r.status, 200);
    assert.match(calledUrl, /model=flux-jack-en/);
    assert.equal(r.headers.get("X-JARVIS-Voice"), "flux-jack-en");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Portuguese neural preview is not silently synthesized with an English voice when Flux is unconfigured", async () => {
  const r = await worker.fetch(req("/speak", { method: "POST", body: { text: "Boa noite.", language: "pt-BR" } }), env);
  const d = await r.json();
  assert.equal(r.status, 503);
  assert.match(d.error, /DEEPGRAM_API_KEY/);
});


test("Deepgram neural voice works when Workers AI binding is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response("voice-without-ai", { headers: { "Content-Type": "audio/mpeg" } });
  };
  try {
    const e = { JARVIS_ACCESS_KEY: secret, DEEPGRAM_API_KEY: "deepgram-test-secret" };
    const r = await worker.fetch(req("/speak", { method: "POST", body: { text: "Boa noite.", language: "pt-BR" } }), e);
    assert.equal(r.status, 200);
    assert.equal(called, true);
    assert.equal(await r.text(), "voice-without-ai");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("JARVIS remains the sole user-facing authority and synthesizes specialist review", async () => {
  const calls = [];
  const e = { ...env, AI: { run: async (model, input) => {
    calls.push({ model, input });
    if (model.includes("gemma")) return { response: "Achado: validar o caso de timeout." };
    if (calls.length === 1) return { response: "Rascunho inicial." };
    return { response: "Resposta final consolidada pelo núcleo JARVIS." };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Revise o código do Worker e os testes." }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(calls.length, 3);
  assert.match(calls[0].model, /gpt-oss-120b/);
  assert.match(calls[1].model, /gemma-4-26b-a4b-it/);
  assert.match(calls[2].model, /gpt-oss-120b/);
  assert.match(calls[2].input.messages.at(-1).content, /núcleo-chefe J\.A\.R\.V\.I\.S\./);
  assert.equal(d.reply, "Resposta final consolidada pelo núcleo JARVIS.");
  assert.doesNotMatch(d.reply, /Gemma|revisão técnica independente/i);
  assert.equal(d.generation.reviewStatus, "completed");
  assert.equal(d.generation.synthesisStatus, "completed");
  assert.equal(d.generation.userFacingAuthority, "jarvis-core");
  assert.equal(d.generation.taskClass, "engineering");
  assert.deepEqual(d.generation.agentPlan, ["jarvis-core", "technical-auditor", "jarvis-synthesis"]);
});

test("reviewer receives no obvious API key values from engineering prompts", async () => {
  let reviewerPrompt = "";
  const e = { ...env, AI: { run: async (model, input) => {
    if (model.includes("gemma")) reviewerPrompt = input.messages[1].content;
    return { response: model.includes("gemma") ? "Sem achados adicionais." : "Resposta principal." };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Revise este código: api_key=very-secret-value" }] } }), e);
  assert.equal(r.status, 200);
  assert.match(reviewerPrompt, /\[REDACTED\]/);
  assert.doesNotMatch(reviewerPrompt, /very-secret-value/);
});

test("writing tasks receive an editorial specialist while JARVIS keeps final authority", async () => {
  const calls = [];
  const e = { ...env, AI: { run: async (model, input) => {
    calls.push({ model, input });
    if (model.includes("gemma")) return { response: "Ajustar clareza e evitar promessa sem evidência." };
    return { response: calls.length === 1 ? "Rascunho de legenda." : "Legenda final revisada pelo JARVIS." };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Escreva uma legenda para divulgar meu serviço." }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(calls.length, 3);
  assert.match(calls[1].input.messages[0].content, /editorial-auditor/);
  assert.deepEqual(d.generation.agentPlan, ["jarvis-core", "editorial-auditor", "jarvis-synthesis"]);
  assert.equal(d.generation.taskClass, "writing");
  assert.equal(d.generation.userFacingAuthority, "jarvis-core");
  assert.equal(d.reply, "Legenda final revisada pelo JARVIS.");
});

test("task-aware routing keeps general conversation on the chief core only", async () => {
  const calls = [];
  const e = { ...env, AI: { run: async (model, input) => {
    calls.push({ model, input });
    return { response: "Resposta principal." };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Oi, como você está?" }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(d.generation.taskClass, "general");
  assert.deepEqual(d.generation.agentPlan, ["jarvis-core"]);
  assert.equal(d.generation.userFacingAuthority, "jarvis-core");
});

test("ordinary conversation does not spend a second model inference", async () => {
  const calls = [];
  const e = { ...env, AI: { run: async model => {
    calls.push(model);
    return { response: "Olá! Como posso ajudar?" };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Bom dia, tudo bem?" }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(d.generation.reviewStatus, "not-needed");
});

test("main answer survives when independent reviewer is unavailable", async () => {
  const e = { ...env, AI: { run: async model => {
    if (model.includes("gemma")) throw new Error("review model temporarily unavailable");
    return { response: "Resposta principal preservada." };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Corrija o bug neste script." }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.match(d.reply, /Resposta principal preservada/);
  assert.equal(d.generation.reviewStatus, "unavailable");
  assert.equal(d.generation.synthesisStatus, "not-needed");
  assert.doesNotMatch(JSON.stringify(d), /temporarily unavailable/);
});

test("durable memory migration defines full conversation archive and provenance fields", async () => {
  const sql = await readFile(new URL("../migrations/0001_continuous_memory.sql", import.meta.url), "utf8");
  for (const table of ["conversations", "messages", "memories", "projects", "tasks", "sessions"]) {
    assert.match(sql, new RegExp("CREATE TABLE IF NOT EXISTS " + table + "\\b"));
  }
  assert.match(sql, /provenance_json/);
  assert.match(sql, /sequence_no/);
  assert.match(sql, /expires_at/);
});

test("all AI role appointments remain proposed until explicit CEO approval", async () => {
  const sql = await readFile(new URL("../migrations/0001_continuous_memory.sql", import.meta.url), "utf8");
  assert.match(sql, /status TEXT NOT NULL DEFAULT 'proposed'/);
  assert.match(sql, /role_appointment_approval_guard_insert/);
  assert.match(sql, /role_appointment_approval_guard_update/);
  assert.match(sql, /NEW\.approved_by != NEW\.user_id/);
  assert.match(sql, /CEO approval required before activating a role/);
});


test("health explicitly reports persistent memory as unavailable without a D1 binding", async () => {
  const r = await worker.fetch(req("/health"), env);
  const d = await r.json();
  assert.equal(d.persistentMemoryConfigured, false);
  assert.equal(d.memoryProvider, "local-browser-only");
});
test("health reports D1-backed conversation persistence only when required tables exist", async () => {
  const DB = { prepare() { return { bind() { return { all: async () => ({ results: [{ name: "jarvis_conversations" }, { name: "jarvis_messages" }, { name: "jarvis_profile_memory" }] }) }; } }; } };
  const e = { ...env, DB };
  const r = await worker.fetch(req("/health"), e);
  const d = await r.json();
  assert.equal(d.d1BindingConfigured, true);
  assert.equal(d.persistentMemoryConfigured, true);
  assert.equal(d.profileMemoryConfigured, true);
  assert.equal(d.memoryPersistenceAvailable, true);
  assert.equal(d.memoryProvider, "cloudflare-d1");
  assert.equal(d.memoryPersistenceStatus, "owner-conversation-api-ready");
  assert.doesNotMatch(JSON.stringify(d), /prepare|database_id|secret/i);
});

test("health does not claim persistent memory when D1 tables are missing", async () => {
  const DB = { prepare() { return { bind() { return { all: async () => ({ results: [{ name: "users" }] }) }; } }; } };
  const r = await worker.fetch(req("/health"), { ...env, DB });
  const d = await r.json();
  assert.equal(d.d1BindingConfigured, true);
  assert.equal(d.persistentMemoryConfigured, false);
  assert.equal(d.profileMemoryConfigured, false);
  assert.equal(d.memoryPersistenceAvailable, false);
  assert.equal(d.memoryPersistenceStatus, "d1-schema-unavailable");
});
test("specialist tasks execute core, reviewer, and chief synthesis in order", async () => {
  const calls = [];
  const e = { ...env, AI: { run: async (model) => {
    calls.push(model);
    if (model === "@cf/google/gemma-4-26b-a4b-it") return { response: "A auditoria não encontrou falhas concretas." };
    return { response: "Resposta final verificada." };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Analise este bug no Worker e proponha uma correção." }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(calls, ["@cf/openai/gpt-oss-120b", "@cf/google/gemma-4-26b-a4b-it", "@cf/openai/gpt-oss-120b"]);
  assert.equal(d.reply, "Resposta final verificada.");
  assert.equal(d.generation.reviewStatus, "completed");
  assert.equal(d.generation.synthesisStatus, "completed");
  assert.equal(d.generation.userFacingAuthority, "jarvis-core");
});
test("specialist outage preserves the core answer instead of failing the conversation", async () => {
  const calls = [];
  const e = { ...env, AI: { run: async (model) => {
    calls.push(model);
    if (model === "@cf/google/gemma-4-26b-a4b-it") throw new Error("reviewer unavailable");
    return { response: "Resposta principal preservada." };
  } } };
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "Revise a arquitetura do Worker." }] } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(calls, ["@cf/openai/gpt-oss-120b", "@cf/google/gemma-4-26b-a4b-it"]);
  assert.equal(d.reply, "Resposta principal preservada.");
  assert.equal(d.generation.reviewStatus, "unavailable");
  assert.equal(d.generation.synthesisStatus, "not-needed");
});


test("migration enforces project and role referential integrity", async () => {
  const sql = await readFile(new URL("../migrations/0001_continuous_memory.sql", import.meta.url), "utf8");
  assert.ok(sql.includes("project_id TEXT REFERENCES projects(id) ON DELETE SET NULL"));
  assert.ok(sql.includes("assigned_role_id TEXT REFERENCES role_appointments(id) ON DELETE SET NULL"));
});

test("D1 memory endpoint rejects unauthenticated reads", async () => {
  const e = { ...env, DB: { prepare() { throw new Error("must not run"); } } };
  const r = await worker.fetch(new Request("https://jarvis.test/memory?conversationId=123e4567-e89b-42d3-a456-426614174000"), e);
  assert.equal(r.status, 401);
});

test("D1 memory endpoint validates conversation identifiers", async () => {
  const e = { ...env, DB: { prepare() { throw new Error("must not run"); } } };
  const r = await worker.fetch(req("/memory?conversationId=not-an-id", { headers: { Authorization: "Bearer " + secret } }), e);
  assert.equal(r.status, 400);
});

test("D1 memory endpoint returns an empty archive for a new conversation", async () => {
  const calls = [];
  const DB = { prepare(sql) { return { bind(...args) { calls.push({ sql, args }); return { first: async () => null, all: async () => ({ results: [] }) }; } }; } };
  const e = { ...env, DB };
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const r = await worker.fetch(new Request("https://jarvis.test/memory?conversationId=" + id, { headers: { Authorization: "Bearer " + secret } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.memoryPersistenceAvailable, true);
  assert.equal(d.conversation, null);
  assert.deepEqual(d.messages, []);
  assert.equal(calls.length, 1);
});

test("D1 memory endpoint restores saved messages in sequence", async () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const DB = {
    prepare(sql) {
      return { bind(...args) {
        if (sql.includes("SELECT id, title")) return { first: async () => ({ id, title: "Conversa salva" }) };
        if (sql.includes("SELECT role, content")) return { all: async () => ({ results: [{ role: "user", content: "Olá", created_at: "2026-12-29T00:00:00.000Z" }, { role: "assistant", content: "Olá! Estou aqui.", created_at: "2026-12-29T00:00:00.000Z" }] }) };
        if (sql.startsWith("UPDATE")) return { run: async () => ({ success: true }) };
        throw new Error("Unexpected SQL");
      } };
    }
  };
  const e = { ...env, DB };
  const r = await worker.fetch(new Request("https://jarvis.test/memory?conversationId=" + id, { headers: { Authorization: "Bearer " + secret } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.conversation.title, "Conversa salva");
  assert.deepEqual(d.messages.map(m => m.role), ["user", "assistant"]);
  assert.equal(d.messages[1].content, "Olá! Estou aqui.");
});

test("D1 memory sync validates messages and batches an owner-scoped archive", async () => {
  let batchStatements = [];
  const DB = {
    prepare(sql) { return { sql, bind(...args) { return { sql, args }; } }; },
    async batch(statements) { batchStatements = statements; return []; }
  };
  const e = { ...env, DB };
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const messages = [{ role: "user", content: "Continuar projeto" }, { role: "assistant", content: "Vamos continuar." }];
  const r = await worker.fetch(req("/memory", { method: "POST", body: { conversationId: id, messages } }), e);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.saved, true);
  assert.equal(d.savedMessages, 2);
  assert.equal(d.memoryPersistenceAvailable, true);
  assert.equal(batchStatements.length, 4);
  assert.match(batchStatements[0].sql, /INSERT INTO jarvis_conversations/);
  assert.match(batchStatements[1].sql, /DELETE FROM jarvis_messages/);
  assert.match(batchStatements[2].sql, /INSERT INTO jarvis_messages/);
  assert.equal(batchStatements[2].args[2], "user");
  assert.equal(batchStatements[3].args[2], "assistant");
  assert.match(batchStatements[0].args[1], /^jenc:v1:/);
  assert.match(batchStatements[2].args[3], /^jenc:v1:/);
  assert.doesNotMatch(batchStatements[2].args[3], /Continuar projeto/);
});

test("D1 memory sync rejects client-supplied owner identity and invalid roles", async () => {
  const e = { ...env, DB: { batch() { throw new Error("must not run"); }, prepare() { throw new Error("must not run"); } } };
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const r = await worker.fetch(req("/memory", { method: "POST", body: { conversationId: id, userId: "someone-else", messages: [{ role: "system", content: "no" }] } }), e);
  assert.equal(r.status, 400);
});

test("D1 profile memory reads an empty owner profile without inventing data", async () => {
  const DB = { prepare(sql) { return { bind() { return { first: async () => null }; } }; } };
  const r = await worker.fetch(new Request("https://jarvis.test/memory/profile", { headers: { Authorization: "Bearer " + secret } }), { ...env, DB });
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(d.facts, {});
  assert.deepEqual(d.notes, []);
});

test("D1 profile memory validates and saves facts and notes for the single owner", async () => {
  let saved = null;
  const DB = { prepare(sql) { return { bind(...args) { return { run: async () => { saved = { sql, args }; } }; } }; } };
  const payload = { facts: { name: "Felipe", items: ["J.A.R.V.I.S."] }, notes: [{ text: "Continuar integração", at: "2026-12-29T00:00:00.000Z" }] };
  const r = await worker.fetch(req("/memory/profile", { method: "POST", body: payload }), { ...env, DB });
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.saved, true);
  assert.equal(d.factCount, 2);
  assert.equal(d.noteCount, 1);
  assert.match(saved.sql, /INSERT INTO jarvis_profile_memory/);
  assert.equal(saved.args[0], "owner");
  assert.match(saved.args[1], /^jenc:v1:/);
  assert.match(saved.args[2], /^jenc:v1:/);
  assert.doesNotMatch(saved.args[1] + saved.args[2], /Felipe|Continuar integração/);
});


test("D1 profile memory rejects incomplete snapshots before touching stored data", async () => {
  const DB = { prepare() { throw new Error("database must not be touched for malformed snapshots"); } };
  const missingFacts = await worker.fetch(req("/memory/profile", { method: "POST", body: { notes: [] } }), { ...env, DB });
  const missingNotes = await worker.fetch(req("/memory/profile", { method: "POST", body: { facts: {} } }), { ...env, DB });
  const invalidFacts = await worker.fetch(req("/memory/profile", { method: "POST", body: { facts: [], notes: [] } }), { ...env, DB });
  assert.equal(missingFacts.status, 400);
  assert.equal(missingNotes.status, 400);
  assert.equal(invalidFacts.status, 400);
});

test("D1 profile memory rejects excessive fact keys without truncating or writing", async () => {
  const DB = { prepare() { throw new Error("database must not be touched for excessive snapshots"); } };
  const facts = Object.fromEntries(Array.from({ length: 21 }, (_, index) => ["fact_" + index, "value"]));
  const r = await worker.fetch(req("/memory/profile", { method: "POST", body: { facts, notes: [] } }), { ...env, DB });
  assert.equal(r.status, 400);
});

test("D1 profile memory rejects oversized notes and unauthenticated access", async () => {
  const DB = { prepare() { throw new Error("must not run"); } };
  const unauth = await worker.fetch(new Request("https://jarvis.test/memory/profile"), { ...env, DB });
  assert.equal(unauth.status, 401);
  const invalid = await worker.fetch(req("/memory/profile", { method: "POST", body: { facts: {}, notes: [{ text: "x".repeat(2001) }] } }), { ...env, DB });
  assert.equal(invalid.status, 400);
});


test("D1 conversation index returns bounded paginated conversation summaries", async () => {
  let sql = "", args = [];
  const DB = { prepare(query) { if (!query.startsWith("UPDATE")) sql = query; return { bind(...values) { if (!query.startsWith("UPDATE")) args = values; if(query.startsWith("UPDATE")) return { run: async () => ({ success: true }) }; return { all: async () => ({ results: [{ id: "c1", title: "Projeto", message_count: 4 }] }) }; } }; } };
  const r = await worker.fetch(new Request("https://jarvis.test/memory/conversations?limit=80&offset=2", { headers: { Authorization: "Bearer " + secret } }), { ...env, DB });
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.limit, 50);
  assert.equal(d.offset, 2);
  assert.equal(d.conversations[0].message_count, 4);
  assert.equal(d.hasMore, false);
  assert.match(sql, /LEFT JOIN jarvis_messages/);
  assert.deepEqual(args, [50, 2]);
});

test("D1 conversation index rejects malformed pagination before querying", async () => {
  const DB = { prepare() { throw new Error("database must not be queried"); } };
  const r = await worker.fetch(new Request("https://jarvis.test/memory/conversations?limit=abc", { headers: { Authorization: "Bearer " + secret } }), { ...env, DB });
  assert.equal(r.status, 400);
});

test("D1 conversation index requires authentication", async () => {
  const DB = { prepare() { throw new Error("database must not be queried"); } };
  const r = await worker.fetch(new Request("https://jarvis.test/memory/conversations"), { ...env, DB });
  assert.equal(r.status, 401);
});


test("voice transcription requires the optional Deepgram secret without leaking configuration", async () => {
  const r = await worker.fetch(new Request("https://jarvis.test/listen", { method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "audio/webm" }, body: new Uint8Array([1,2,3]) }), env);
  const d = await r.json();
  assert.equal(r.status, 503);
  assert.match(d.error, /transcrição de voz não configurada/i);
  assert.doesNotMatch(JSON.stringify(d), /test-only-secret/);
});

test("voice transcription rejects unsupported media types", async () => {
  const e = { ...env, DEEPGRAM_API_KEY: "private-test-key" };
  const r = await worker.fetch(new Request("https://jarvis.test/listen", { method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "text/plain" }, body: "audio" }), e);
  assert.equal(r.status, 415);
});

test("voice transcription rejects unauthenticated requests", async () => {
  const e = { ...env, DEEPGRAM_API_KEY: "private-test-key" };
  const r = await worker.fetch(new Request("https://jarvis.test/listen", { method: "POST", headers: { "Content-Type": "audio/webm" }, body: new Uint8Array([1,2,3]) }), e);
  assert.equal(r.status, 401);
});

test("Worker origin serves the app with hardened browser security headers", async () => {
  const ASSETS = { fetch: async () => new Response("<!doctype html><title>JARVIS</title>", { headers: { "Content-Type": "text/html" } }) };
  const r = await worker.fetch(new Request("https://jarvis-core-api.felipepassos018.workers.dev/", { headers: { Origin: "https://jarvis-core-api.felipepassos018.workers.dev" } }), { ...env, ASSETS });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(r.headers.get("Referrer-Policy"), "no-referrer");
  assert.equal(r.headers.get("X-Frame-Options"), "DENY");
  assert.match(r.headers.get("Permissions-Policy"), /microphone=\(self\)/);
});

test("Cloudflare Access mode fails closed and never falls back to the legacy bearer key", async () => {
  const r = await worker.fetch(req("/chat", { method: "POST", body: { messages: [{ role: "user", content: "oi" }] } }), {
    ...env, CF_ACCESS_TEAM_DOMAIN: "jarvis.cloudflareaccess.com", CF_ACCESS_AUD: "expected-app-audience", CF_ACCESS_OWNER_EMAIL: "owner@example.com"
  });
  assert.equal(r.status, 401);
});

test("Worker accepts its own origin for same-origin frontend requests", async () => {
  const r = await worker.fetch(new Request("https://jarvis-core-api.felipepassos018.workers.dev/health", { headers: { Origin: "https://jarvis-core-api.felipepassos018.workers.dev" } }), env);
  assert.equal(r.status, 200);
});

test("D1 archive encrypts data at rest and decrypts it only for an authenticated owner read", async () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";
  let savedTitle = "";
  let savedMessages = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          if (sql.includes("INSERT INTO jarvis_conversations")) savedTitle = args[1];
          if (sql.includes("INSERT INTO jarvis_messages")) savedMessages.push({ role: args[2], content: args[3], created_at: args[4] });
          if (sql.startsWith("SELECT id, title")) return { first: async () => ({ id, title: savedTitle, created_at: "2026-12-29", updated_at: "2026-12-29" }) };
          if (sql.startsWith("SELECT role, content")) return { all: async () => ({ results: savedMessages }) };
          if (sql.startsWith("UPDATE")) return { run: async () => ({ success: true }) };
          return { run: async () => ({ success: true }) };
        }
      };
    },
    async batch() { return []; }
  };
  const e = { ...env, DB };
  const messages = [{ role: "user", content: "Minha conversa privada" }, { role: "assistant", content: "Informação confidencial" }];
  const save = await worker.fetch(req("/memory", { method: "POST", body: { conversationId: id, messages } }), e);
  assert.equal(save.status, 200);
  assert.match(savedTitle, /^jenc:v1:/);
  assert.match(savedMessages[0].content, /^jenc:v1:/);
  assert.doesNotMatch(savedTitle + savedMessages.map(m => m.content).join(" "), /Minha conversa privada|Informação confidencial/);
  const read = await worker.fetch(new Request("https://jarvis.test/memory?conversationId=" + id, { headers: { Authorization: "Bearer " + secret } }), e);
  const data = await read.json();
  assert.equal(read.status, 200);
  assert.equal(data.conversation.title, "Minha conversa privada");
  assert.deepEqual(data.messages.map(m => m.content), ["Minha conversa privada", "Informação confidencial"]);
  assert.equal(data.archiveEncryption, "AES-256-GCM");
});

test("Cloudflare Access accepts a correctly signed owner-session JWT for the configured audience", async () => {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"]
  );
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  jwk.kid = "jarvis-test-kid";
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const head = encode({ alg: "RS256", typ: "JWT", kid: jwk.kid });
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({ iss: "https://jarvis.cloudflareaccess.com", aud: ["expected-app-audience"], sub: "owner-test", email: "owner@example.com", exp: now + 300, nbf: now - 5 });
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(head + "." + payload));
  const token = head + "." + payload + "." + Buffer.from(signature).toString("base64url");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    if (String(url).endsWith("/cdn-cgi/access/certs")) return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "Content-Type": "application/json" } });
    return originalFetch(url);
  };
  try {
    const request = new Request("https://jarvis.test/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + secret, "Cf-Access-Jwt-Assertion": token },
      body: JSON.stringify({ messages: [{ role: "user", content: "Olá." }] })
    });
    const response = await worker.fetch(request, { ...env, CF_ACCESS_TEAM_DOMAIN: "jarvis.cloudflareaccess.com", CF_ACCESS_AUD: "expected-app-audience", CF_ACCESS_OWNER_EMAIL: "owner@example.com" });
    assert.equal(response.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("D1 profile memory round-trips encrypted facts and notes", async () => {
  let stored = null;
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          if (sql.startsWith("INSERT INTO jarvis_profile_memory")) return { run: async () => { stored = { facts_json: args[1], notes_json: args[2], updated_at: args[3] }; } };
          if (sql.startsWith("SELECT facts_json")) return { first: async () => stored };
          if (sql.startsWith("UPDATE jarvis_profile_memory")) return { run: async () => ({ success: true }) };
          return { run: async () => ({ success: true }) };
        }
      };
    }
  };
  const e = { ...env, DB };
  const payload = { facts: { name: "Felipe", items: ["Memória privada"] }, notes: [{ text: "Lembrar integração de voz" }] };
  const save = await worker.fetch(req("/memory/profile", { method: "POST", body: payload }), e);
  assert.equal(save.status, 200);
  assert.match(stored.facts_json, /^jenc:v1:/);
  assert.match(stored.notes_json, /^jenc:v1:/);
  assert.doesNotMatch(stored.facts_json + stored.notes_json, /Felipe|Memória privada|integração de voz/);
  const read = await worker.fetch(new Request("https://jarvis.test/memory/profile", { headers: { Authorization: "Bearer " + secret } }), e);
  const data = await read.json();
  assert.equal(read.status, 200);
  assert.deepEqual(data.facts, payload.facts);
  assert.equal(data.notes[0].text, payload.notes[0].text);
  assert.equal(data.archiveEncryption, "AES-256-GCM");
});

test("legacy D1 archive migration encrypts old conversation, message, and profile records", async () => {
  const statements = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          if (sql.startsWith("SELECT id, title")) return { all: async () => ({ results: [{ id: "c-old", title: "Título antigo" }] }) };
          if (sql.startsWith("SELECT id, conversation_id")) return { all: async () => ({ results: [{ id: "m-old", conversation_id: "c-old", role: "user", content: "Mensagem antiga", created_at: "2026-12-01" }] }) };
          if (sql.startsWith("SELECT id, facts_json")) return { all: async () => ({ results: [{ id: "owner", facts_json: "{\"name\":\"Felipe\"}", notes_json: "[{\"text\":\"Nota antiga\"}]" }] }) };
          if (sql.startsWith("UPDATE")) return { sql, args };
          if (sql.startsWith("SELECT (SELECT COUNT")) return { first: async () => ({ remaining: 0 }) };
          return { sql, args };
        }
      };
    },
    async batch(batch) { statements.push(...batch); return []; }
  };
  const response = await worker.fetch(req("/memory/encrypt-legacy", { method: "POST", headers: { Authorization: "Bearer " + secret } }), { ...env, DB });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.complete, true);
  assert.equal(data.remaining, 0);
  assert.deepEqual(data.migrated, { conversations: 1, messages: 1, profiles: 1 });
  assert.equal(statements.length, 3);
  for (const statement of statements) {
    assert.ok(statement.args.some(value => typeof value === "string" && value.startsWith("jenc:v1:")));
    assert.doesNotMatch(JSON.stringify(statement.args), /Título antigo|Mensagem antiga|Felipe|Nota antiga/);
  }
});

test("legacy archive migration requires owner authentication", async () => {
  const DB = { prepare() { throw new Error("unauthenticated migration must not query D1"); } };
  const response = await worker.fetch(new Request("https://jarvis.test/memory/encrypt-legacy", { method: "POST" }), { ...env, DB });
  assert.equal(response.status, 401);
});

test("Cloudflare Access rejects a valid JWT issued to a different email when owner binding is configured", async () => {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"]
  );
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  jwk.kid = "jarvis-test-kid-other";
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const head = encode({ alg: "RS256", typ: "JWT", kid: jwk.kid });
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({ iss: "https://jarvis.cloudflareaccess.com", aud: ["expected-app-audience"], sub: "other-user", email: "intruder@example.com", exp: now + 300, nbf: now - 5 });
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(head + "." + payload));
  const token = head + "." + payload + "." + Buffer.from(signature).toString("base64url");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => String(url).endsWith("/cdn-cgi/access/certs")
    ? new Response(JSON.stringify({ keys: [jwk] }), { headers: { "Content-Type": "application/json" } })
    : originalFetch(url);
  try {
    const request = new Request("https://jarvis.test/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + secret, "Cf-Access-Jwt-Assertion": token },
      body: JSON.stringify({ messages: [{ role: "user", content: "Olá." }] })
    });
    const response = await worker.fetch(request, { ...env, CF_ACCESS_TEAM_DOMAIN: "jarvis.cloudflareaccess.com", CF_ACCESS_AUD: "expected-app-audience", CF_ACCESS_OWNER_EMAIL: "owner@example.com" });
    assert.equal(response.status, 401);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Deepgram Flux TTS sends Brazilian Renato voice through the US endpoint with calm delivery and optional zero retention", async () => {
  const originalFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url: String(url), init });
    return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "audio/mpeg" } });
  };
  try {
    const request = req("/speak", { method: "POST", body: { text: "Olá, Felipe.", language: "pt-BR" } });
    const response = await worker.fetch(request, { ...env, DEEPGRAM_API_KEY: "deepgram-test" });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-JARVIS-Voice"), "flux-renato-pt");
    assert.equal(seen[0].url, "https://api.us.deepgram.com/v2/speak?model=flux-renato-pt&encoding=mp3&speed=0.95&expressivity=-1&mip_opt_out=true");
    const privateResponse = await worker.fetch(req("/speak", { method: "POST", body: { text: "Olá, Felipe.", language: "pt-BR" } }), { ...env, DEEPGRAM_API_KEY: "deepgram-test", DEEPGRAM_ZERO_RETENTION: "true" });
    assert.equal(privateResponse.status, 200);
    assert.match(seen[1].url, /mip_opt_out=true/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Deepgram Nova-3 transcription uses US regional endpoint and zero-retention when enabled", async () => {
  const originalFetch = globalThis.fetch;
  let seenUrl = "";
  globalThis.fetch = async (url) => {
    seenUrl = String(url);
    return new Response(JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: "Teste de voz." }] }] } }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const request = new Request("https://jarvis.test/listen", { method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "audio/mp4" }, body: new Uint8Array([1, 2, 3]) });
    const response = await worker.fetch(request, { ...env, DEEPGRAM_API_KEY: "deepgram-test", DEEPGRAM_ZERO_RETENTION: "true" });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.transcript, "Teste de voz.");
    assert.match(seenUrl, /^https:\/\/api\.us\.deepgram\.com\/v1\/listen\?/);
    assert.match(seenUrl, /model=nova-3/);
    assert.match(seenUrl, /language=pt-BR/);
    assert.match(seenUrl, /mip_opt_out=true/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("agent task API requires owner authentication", async () => {
  const r = await worker.fetch(new Request("https://jarvis.test/agents/tasks", { method: "GET" }), env);
  assert.equal(r.status, 401);
});

test("agent task API validates and encrypts queued tasks", async () => {
  let inserted = false;
  const DB = { prepare(sql) { return { bind(...values) { return { run: async () => { if (sql.startsWith("INSERT INTO jarvis_agent_tasks")) { inserted = true; assert.match(values[1], /^jenc:v1:/); assert.match(values[2], /^jenc:v1:/); } return { success: true }; }, first: async () => null, all: async () => ({ results: [] }) }; } }; } };
  const r = await worker.fetch(req("/agents/tasks", { method: "POST", body: { title: "Revisar arquitetura", prompt: "Avalie os riscos e proponha melhorias seguras." } }), { ...env, DB });
  const d = await r.json();
  assert.equal(r.status, 202);
  assert.equal(d.accepted, true);
  assert.equal(d.task.status, "queued");
  assert.equal(d.task.taskClass, "engineering");
  assert.equal(inserted, true);
});

test("agent task API rejects oversized or empty task descriptions", async () => {
  const DB = { prepare() { return { bind() { return { run: async () => ({ success: true }) }; } }; } };
  const empty = await worker.fetch(req("/agents/tasks", { method: "POST", body: { title: "", prompt: "" } }), { ...env, DB });
  const huge = await worker.fetch(req("/agents/tasks", { method: "POST", body: { title: "Análise", prompt: "x".repeat(5001) } }), { ...env, DB });
  assert.equal(empty.status, 400);
  assert.equal(huge.status, 400);
});


test("agent runtime status advertises the deployed three-task concurrency limit", async () => {
  const DB = { prepare(sql) { return { bind() { return { first: async () => ({ last_tick_at: "2026-12-29T17:00:00.000Z", last_status: "idle" }) }; } }; } };
  const r = await worker.fetch(req("/agents/status", { headers: { Authorization: "Bearer " + secret } }), { ...env, DB });
  const data = await r.json();
  assert.equal(r.status, 200);
  assert.equal(data.maxTasksPerCycle, 3);
  assert.equal(data.cycleMinutes, 5);
});

test("mission control page is linked from the home screen and uses protected task APIs", async () => {
  const page = await readFile(new URL("../public/agents.html", import.meta.url), "utf8");
  const missionScript = await readFile(new URL("../public/agents.js", import.meta.url), "utf8");
  const home = (await readFile(new URL("../public/index.html", import.meta.url), "utf8")) + "\n" + await readFile(new URL("../public/app.js", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/styles.css", import.meta.url), "utf8") + "\n" + await readFile(new URL("../public/avatar3d.js", import.meta.url), "utf8");
  assert.match(home, /href="\.\/agents\.html"/);
  assert.match(missionScript, /\/departments\/status/);
  assert.match(missionScript, /\/departments\/tasks/);
  assert.match(missionScript, /credentials:'include'/);
  assert.match(page, /Adicionar à fila segura/);
});

test("five-minute scheduler records idle heartbeats without spending model calls or changing completion time", async () => {
  const calls = [];
  const queries = [];
  const DB = { prepare(sql) { queries.push(sql); return { bind() { return { run: async () => ({ success: true }), first: async () => null }; } }; } };
  const e = { ...env, DB, AI: { run: async (...args) => { calls.push(args); return { response: "unexpected" }; } } };
  let pending;
  await worker.scheduled({}, e, { waitUntil(promise) { pending = promise; } });
  assert.ok(pending);
  await pending;
  assert.equal(calls.length, 0);
  const heartbeat = queries.find(sql => sql.includes("INSERT INTO jarvis_agent_runtime"));
  assert.ok(heartbeat);
  assert.match(heartbeat, /last_completed_at, last_status/);
  assert.doesNotMatch(heartbeat, /last_completed_at = excluded\.last_completed_at/);
});

test("agent runtime migration and five-minute Cron Trigger are present", async () => {
  const config = JSON.parse(await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  assert.deepEqual(config.triggers.crons, ["*/5 * * * *"]);
  const sql = await readFile(new URL("../migrations/0004_agent_runtime.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS jarvis_agent_tasks/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS jarvis_agent_runtime/);
  assert.match(sql, /attempts >= 0 AND attempts <= 3/);
  assert.match(sql, /needs_approval/);
  assert.match(sql, /lease_until/);
});


test("agent runtime executes one encrypted task, stores encrypted output, and records success", async () => {
  const enc = async value => {
    const material = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("JARVIS-D1-ARCHIVE-ENCRYPTION-V1:" + secret));
    const key = await crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
    const b64 = bytes => Buffer.from(bytes).toString("base64");
    return "jenc:v1:" + b64(iv) + ":" + b64(new Uint8Array(bytes));
  };
  const task = { id: "task-1", title: await enc("Revisão"), prompt: await enc("Analise riscos."), task_class: "engineering", attempts: 1 };
  const writes = [];
  const DB = { prepare(sql) { return { bind(...args) { return {
    run: async () => { writes.push({ sql, args }); return { success: true }; },
    first: async () => sql.includes("RETURNING id, title, prompt") ? task : null
  }; } }; } };
  const calls = [];
  const result = await runAgentCycle({ ...env, DB, AI: { run: async (model, input) => { calls.push({ model, input }); return { response: "Plano seguro concluído." }; } } });
  assert.equal(result.status, "succeeded");
  assert.equal(result.taskId, "task-1");
  assert.equal(calls.length, 1);
  assert.match(calls[0].input.messages[1].content, /Analise riscos\./);
  const completion = writes.find(entry => entry.sql.includes("SET status = 'succeeded'"));
  assert.ok(completion, "task completion must be persisted");
  assert.match(completion.args[0], /^jenc:v1:/, "result must be encrypted at rest");
  assert.ok(writes.some(entry => entry.sql.includes("last_status = 'succeeded'")), "runtime heartbeat must record success");
});



test("agent runtime falls back to GLM when the primary model fails", async () => {
  const enc = async value => {
    const material = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("JARVIS-D1-ARCHIVE-ENCRYPTION-V1:" + secret));
    const key = await crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
    const b64 = bytes => Buffer.from(bytes).toString("base64");
    return "jenc:v1:" + b64(iv) + ":" + b64(new Uint8Array(bytes));
  };
  const task = { id: "fallback-task", title: await enc("Revisão"), prompt: await enc("Verifique a lógica."), task_class: "engineering", attempts: 1 };
  const writes = [];
  const DB = { prepare(sql) { return { bind(...args) { return {
    run: async () => { writes.push({ sql, args }); return { success: true }; },
    first: async () => sql.includes("RETURNING id, title, prompt") ? task : null
  }; } }; } };
  const models = [];
  const result = await runAgentCycle({ ...env, DB, AI: { run: async model => {
    models.push(model);
    if (models.length === 1) throw new Error("primary unavailable");
    return { response: "Resposta pelo modelo alternativo." };
  } } });
  assert.equal(result.status, "succeeded");
  assert.deepEqual(models, ["@cf/openai/gpt-oss-120b", "@cf/zai-org/glm-4.7-flash"]);
  const completion = writes.find(entry => entry.sql.includes("SET status = 'succeeded'"));
  assert.equal(completion.args[1], "@cf/zai-org/glm-4.7-flash");
});

test("agent runtime requeues a failed task below the attempt limit without exposing provider errors", async () => {
  const enc = async value => {
    const material = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("JARVIS-D1-ARCHIVE-ENCRYPTION-V1:" + secret));
    const key = await crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
    const b64 = bytes => Buffer.from(bytes).toString("base64");
    return "jenc:v1:" + b64(iv) + ":" + b64(new Uint8Array(bytes));
  };
  const task = { id: "retry-task", title: await enc("Revisão"), prompt: await enc("Verifique."), task_class: "engineering", attempts: 1 };
  const writes = [];
  const DB = { prepare(sql) { return { bind(...args) { return {
    run: async () => { writes.push({ sql, args }); return { success: true }; },
    first: async () => sql.includes("RETURNING id, title, prompt") ? task : null
  }; } }; } };
  const result = await runAgentCycle({ ...env, DB, AI: { run: async () => { throw new Error("private provider detail"); } } });
  assert.equal(result.status, "error");
  const retry = writes.find(entry => entry.sql.includes("last_error = ? WHERE id = ? AND status = 'running' AND lease_until = ?"));
  assert.ok(retry);
  assert.equal(retry.args[0], 3);
  assert.match(retry.args[2], /Falha ao executar tarefa/);
  assert.equal(retry.args[3], task.id);
  assert.doesNotMatch(retry.args[2], /private provider detail/);
});

test("agent runtime recovers expired leases and enforces the three-attempt ceiling", async () => {
  const statements = [];
  const DB = { prepare(sql) { return { bind(...args) { return {
    run: async () => { statements.push({ sql, args }); return { success: true }; },
    first: async () => null
  }; } }; } };
  const result = await runAgentCycle({ ...env, DB });
  assert.equal(result.status, "idle");
  const recovery = statements.find(entry => entry.sql.includes("lease_until < ?"));
  assert.ok(recovery);
  assert.match(recovery.sql, /attempts >= \?/);
  assert.equal(recovery.args[0], 3);
});


test("scheduled agent runtime processes up to three distinct tasks concurrently with a database-enforced global cap", async () => {
  const encryptFixture = async value => {
    const material = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("JARVIS-D1-ARCHIVE-ENCRYPTION-V1:" + secret));
    const key = await crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
    const b64 = bytes => Buffer.from(bytes).toString("base64");
    return "jenc:v1:" + b64(iv) + ":" + b64(new Uint8Array(bytes));
  };
  const queued = await Promise.all([1, 2, 3].map(async n => ({
    id: "parallel-" + n,
    title: await encryptFixture("Tarefa " + n),
    prompt: await encryptFixture("Analise segura " + n),
    task_class: "engineering",
    attempts: 1
  })));
  const writes = [];
  const claims = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            first: async () => {
              if (sql.includes("RETURNING id, title, prompt")) {
                claims.push({ sql, args });
                return queued.shift() || null;
              }
              return null;
            },
            run: async () => { writes.push({ sql, args }); return { success: true }; }
          };
        }
      };
    }
  };
  let active = 0;
  let maxActive = 0;
  const result = await runAgentCycle({ ...env, DB, AI: { run: async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, 15));
    active -= 1;
    return { response: "Resultado seguro." };
  } } }, { maxConcurrency: 3 });
  assert.equal(result.status, "succeeded");
  assert.equal(result.processed, 3);
  assert.equal(result.succeeded, 3);
  assert.equal(maxActive, 3);
  assert.equal(claims.length, 3);
  assert.ok(claims.every(claim => claim.args[3] === 3));
  assert.ok(claims.every(claim => claim.sql.includes("SELECT COUNT(*) FROM jarvis_agent_tasks WHERE status = 'running'")));
  assert.equal(writes.filter(write => write.sql.includes("SET status = 'succeeded'")).length, 3);
});


test("GitHub Pages frontend routes core API traffic to the Cloudflare Worker", async () => {
  const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
  const mission = await readFile(new URL("../public/agents.html", import.meta.url), "utf8");
  const missionScript = await readFile(new URL("../public/agents.js", import.meta.url), "utf8");
  assert.ok(app.includes('API_URL="https://jarvis-core-api.felipepassos018.workers.dev/chat"'));
  assert.ok(missionScript.includes('API="https://jarvis-core-api.felipepassos018.workers.dev"'));
});


test("department status endpoint exposes two separate server-side teams", async () => {
  const DB = { prepare(sql) { const result = sql.includes("jarvis_department_runtime") ? { results: [
    { department_id: "revenue", last_status: "idle", last_tick_at: "2026-12-30T00:00:00.000Z" },
    { department_id: "engineering", last_status: "succeeded", last_tick_at: "2026-12-30T00:05:00.000Z" }
  ] } : { results: [] }; return { all: async () => result, bind() { return { all: async () => result }; } }; } };
  const response = await worker.fetch(req("/departments/status", { headers: { Authorization: "Bearer " + secret } }), { ...env, DB });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.departments.revenue.label, "Equipe de Receita");
  assert.equal(data.departments.engineering.label, "Equipe Técnica");
  assert.equal(data.executionModel, "shared-workers-ai-with-independent-department-queues");
});

test("department task API validates team ownership and encrypts queued task content", async () => {
  let inserted = false;
  let encryptedTitle = "";
  let encryptedPrompt = "";
  const DB = { prepare(sql) { return { bind(...args) { return {
    run: async () => { if (sql.includes("INSERT INTO jarvis_department_tasks")) { inserted = true; encryptedTitle = args[2]; encryptedPrompt = args[3]; } return { success: true }; },
    first: async () => ({ id: "dept-task-1", department_id: "revenue", status: "queued", created_at: "2026-12-30T00:00:00.000Z" })
  }; } }; } };
  const invalid = await worker.fetch(req("/departments/tasks", { method: "POST", body: { departmentId: "sales", title: "Lead", prompt: "Buscar clientes", idempotencyKey: "mission-invalid-001" } }), { ...env, DB });
  assert.equal(invalid.status, 400);
  const response = await worker.fetch(req("/departments/tasks", { method: "POST", body: { departmentId: "revenue", title: "Auditar oferta", prompt: "Revisar a oferta aprovada sem enviar mensagens.", idempotencyKey: "mission-revenue-001" } }), { ...env, DB });
  const data = await response.json();
  assert.equal(response.status, 202);
  assert.equal(data.task.departmentId, "revenue");
  assert.equal(inserted, true);
  assert.match(encryptedTitle, /^jenc:v1:/);
  assert.match(encryptedPrompt, /^jenc:v1:/);
});

test("five-minute scheduler seeds and runs both independent department cycles", async () => {
  const statements = [];
  const DB = { prepare(sql) { return { bind(...args) { return {
    run: async () => { statements.push({ sql, args }); return { success: true }; },
    first: async () => null,
    all: async () => ({ results: [] })
  }; } }; } };
  const pending = [];
  await worker.scheduled({}, { ...env, DB }, { waitUntil(promise) { pending.push(promise); } });
  assert.equal(pending.length, 1);
  await Promise.all(pending);
  const seeds = statements.filter(item => item.sql.includes("INSERT INTO jarvis_department_tasks"));
  assert.equal(seeds.length, 2);
  assert.deepEqual(seeds.map(item => item.args[1]).sort(), ["engineering", "revenue"]);
  const heartbeats = statements.filter(item => item.sql.includes("INSERT INTO jarvis_department_runtime"));
  assert.equal(heartbeats.length, 2);
});

test("department migration creates isolated queues and per-team runtime state", async () => {
  const sql = await readFile(new URL("../migrations/0005_independent_departments.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS jarvis_department_tasks/);
  assert.match(sql, /department_id IN \('revenue','engineering'\)/);
  assert.match(sql, /idempotency_key TEXT NOT NULL UNIQUE/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS jarvis_department_runtime/);
});

test("health does not claim department queues before migration is present", async () => {
  const response = await worker.fetch(req("/health"), env);
  const data = await response.json();
  assert.equal(data.departmentRuntimeConfigured, false);
  assert.deepEqual(data.independentDepartments, []);
});

test("department task and status endpoints require owner authentication", async () => {
  const response = await worker.fetch(new Request("https://jarvis.test/departments/status"), env);
  assert.equal(response.status, 401);
});

test("department runtime executes and encrypts a task within its own queue", async () => {
  const enc = async value => {
    const material = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("JARVIS-D1-ARCHIVE-ENCRYPTION-V1:" + secret));
    const key = await crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
    return "jenc:v1:" + Buffer.from(iv).toString("base64") + ":" + Buffer.from(bytes).toString("base64");
  };
  const task = { id: "revenue-task-1", title: await enc("Revisar oferta"), prompt: await enc("Avalie a oferta sem inventar clientes."), attempts: 1 };
  const writes = [];
  const DB = { prepare(sql) { return { bind(...args) { return {
    first: async () => sql.includes("SELECT id FROM jarvis_department_tasks WHERE idempotency_key") ? { id: "daily-existing" } : sql.includes("RETURNING id, title, prompt") ? task : null,
    all: async () => ({ results: [] }),
    run: async () => { writes.push({ sql, args }); return { success: true }; }
  }; } }; } };
  const models = [];
  const result = await runDepartmentCycle({ ...env, DB, AI: { run: async model => { models.push(model); return { response: "Relatório preparado com limitações registradas." }; } } }, "revenue", { now: new Date("2026-12-30T12:00:00.000Z") });
  assert.equal(result.status, "succeeded");
  assert.equal(result.departmentId, "revenue");
  assert.equal(models.length, 1);
  assert.ok(writes.some(item => item.sql.includes("INSERT INTO jarvis_department_runtime")));
  const completion = writes.find(item => item.sql.includes("SET status = ?, result = ?"));
  assert.ok(completion);
  assert.equal(completion.args[0], "succeeded");
  assert.match(completion.args[1], /^jenc:v1:/);
});

test("VAPID public key is generated while the private JWK is encrypted in D1", async () => {
  let saved = null;
  const DB = { prepare(sql) {
    return {
      first: async () => saved,
      bind(...args) { return {
        run: async () => { saved = { id: "vapid", public_key: args[0], private_key: args[1] }; return { success: true }; },
        first: async () => saved
      }; }
    };
  } };
  const result = await getVapidPublicKey({ ...env, DB });
  assert.equal(result.publicKey.length, 87);
  assert.match(saved.private_key, /^jenc:v1:/);
  assert.doesNotMatch(JSON.stringify(saved), /test-only-secret/);
});

test("Web Push accepts Apple endpoints and rejects arbitrary external endpoints", async () => {
  let stored = null;
  const DB = { prepare(sql) { return { bind(...args) { return { run: async () => { stored = args; return { success: true }; } }; } }; } };
  const subscription = { endpoint: "https://web.push.apple.com/device/test", keys: { p256dh: "dGVzdA", auth: "dGVzdA" } };
  const result = await savePushSubscription({ ...env, DB }, subscription);
  assert.equal(result.subscribed, true);
  assert.match(stored[2], /^jenc:v1:/);
  await assert.rejects(() => savePushSubscription({ ...env, DB }, { ...subscription, endpoint: "https://attacker.example/collect" }), /não permitido/);
});

test("approval marker creates an encrypted approval record and owner decisions are recorded", async () => {
  const rows = new Map();
  const DB = { prepare(sql) {
    return {
      all: async () => ({ results: sql.includes("FROM jarvis_approvals") ? [...rows.values()] : [] }),
      bind(...args) { return {
        run: async () => {
          if (sql.includes("INSERT INTO jarvis_approvals")) rows.set(args[0], { id: args[0], department_id: args[1], task_id: args[2], payload: args[3], status: "pending", created_at: args[4], updated_at: args[5] });
          if (sql.includes("UPDATE jarvis_approvals")) { const row=rows.get(args[4]); if(row){row.status=args[0];row.decided_at=args[2];row.updated_at=args[3];} }
          return { success: true };
        },
        first: async () => {
          if (sql.includes("SELECT id FROM jarvis_approvals")) return [...rows.values()].find(row=>row.task_id===args[0]) || null;
          if (sql.includes("SELECT id, status FROM jarvis_approvals")) return rows.get(args[0]) || null;
          return null;
        }
      }; }
    };
  } };
  const output = 'Relatório preparado.\n[[JARVIS_APPROVAL_REQUEST]]{"title":"Aprovar envio","summary":"Enviar uma candidatura exige sua autorização.","actionKind":"external-message","details":"Rascunho pronto; nenhuma mensagem foi enviada."}';
  const created = await createApprovalFromOutput({ ...env, DB }, "revenue", "task-approval-123", output);
  assert.ok(created?.id);
  const listed = await listApprovals({ ...env, DB });
  assert.equal(listed[0].title, "Aprovar envio");
  assert.equal(listed[0].status, "pending");
  const decision = await decideApproval({ ...env, DB }, created.id, "approved", "Autorizado para próxima etapa.", "ceo");
  assert.equal(decision.updated, true);
  assert.equal(decision.status, "approved");
  assert.equal((await decideApproval({ ...env, DB }, created.id, "rejected", "", "ceo")).reason, "already-decided");
});

test("notification and approval endpoints require owner authentication", async () => {
  assert.equal((await worker.fetch(new Request("https://jarvis.test/notifications/status"), env)).status, 401);
  assert.equal((await worker.fetch(new Request("https://jarvis.test/approvals"), env)).status, 401);
});

test("health reports notification schema unavailable before migration 0006", async () => {
  const response = await worker.fetch(req("/health"), env);
  const data = await response.json();
  assert.equal(data.notificationsRuntimeConfigured, false);
});

test("push migration creates encrypted subscriptions and approval records", async () => {
  const sql = await readFile(new URL("../migrations/0006_push_and_approvals.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS jarvis_push_config/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS jarvis_push_subscriptions/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS jarvis_approvals/);
  assert.match(sql, /status IN \('pending','approved','rejected','expired'\)/);
});

test("health confirms notification schema only when all push and approval tables exist", async () => {
  const names = ["jarvis_conversations","jarvis_messages","jarvis_profile_memory","jarvis_agent_tasks","jarvis_agent_runtime","jarvis_department_tasks","jarvis_department_runtime","jarvis_push_config","jarvis_push_subscriptions","jarvis_approvals"];
  const DB = { prepare() { return { bind(...args) { return { all: async () => ({ results: args.map(name => ({ name })) }) }; } }; } };
  const response = await worker.fetch(req("/health"), { ...env, DB });
  const data = await response.json();
  assert.equal(data.departmentRuntimeConfigured, true);
  assert.equal(data.notificationsRuntimeConfigured, true);
});

test("notification subscription route accepts only authenticated owner requests", async () => {
  let inserted = false;
  const DB = { prepare() { return { bind() { return { run: async () => { inserted = true; return { success: true }; } }; } }; } };
  const response = await worker.fetch(req("/notifications/subscribe", { method: "POST", body: { subscription: { endpoint: "https://web.push.apple.com/device/test", keys: { p256dh: "dGVzdA", auth: "dGVzdA" } } } }), { ...env, DB });
  assert.equal(response.status, 201);
  assert.equal(inserted, true);
});

test("configured app origin receives credentialed CORS for Access-backed PWA calls", async () => {
  const response = await worker.fetch(new Request("https://jarvis.test/notifications/subscribe", { method: "OPTIONS", headers: { Origin: "https://felipepassos018-maker.github.io" } }), env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://felipepassos018-maker.github.io");
  assert.equal(response.headers.get("Access-Control-Allow-Credentials"), "true");
});


test("trusted device session is issued as a 30-day HttpOnly cookie and authorizes later requests", async () => {
  const sessions = new Map();
  const DB = { prepare(sql) {
    return { bind(...args) {
      return {
        run: async () => {
          if (sql.includes("INSERT INTO jarvis_device_sessions")) sessions.set(args[0], { token_hash: args[0], expires_at: args[2], revoked_at: null });
          if (sql.includes("UPDATE jarvis_device_sessions SET last_used_at")) return { success: true };
          return { success: true };
        },
        first: async () => sql.includes("SELECT token_hash FROM jarvis_device_sessions")
          ? [...sessions.values()].find(row => row.token_hash === args[0] && !row.revoked_at && row.expires_at > args[1]) || null
          : null
      };
    } };
  } };
  const create = await worker.fetch(new Request("https://jarvis.test/session/create", { method: "POST", headers: { Authorization: "Bearer " + secret } }), { ...env, DB });
  assert.equal(create.status, 200);
  const cookie = create.headers.get("Set-Cookie");
  assert.match(cookie, /^__Host-jarvis_device=[a-f0-9]{64}; Path=\/; Max-Age=2592000; Secure; HttpOnly; SameSite=Strict$/);
  const token = cookie.match(/^(__Host-jarvis_device=[^;]+)/)[1];
  const status = await worker.fetch(new Request("https://jarvis.test/session/status", { headers: { Cookie: token } }), { ...env, DB });
  assert.deepEqual(await status.json(), { authenticated: true, method: "trusted-device-session", expiresInDays: 30 });
  const chat = await worker.fetch(new Request("https://jarvis.test/chat", { method: "POST", headers: { "Content-Type": "application/json", Cookie: token }, body: JSON.stringify({ messages: [{ role: "user", content: "Oi, JARVIS." }] }) }), { ...env, DB });
  assert.equal(chat.status, 200);
});

test("trusted device session can be revoked and does not accept a malformed cookie", async () => {
  let revoked = false;
  const DB = { prepare(sql) { return { bind(...args) { return {
    run: async () => { if (sql.includes("SET revoked_at")) revoked = true; return { success: true }; },
    first: async () => null
  }; } }; } };
  const malformed = await worker.fetch(new Request("https://jarvis.test/session/status", { headers: { Cookie: "__Host-jarvis_device=bad" } }), { ...env, DB });
  assert.equal((await malformed.json()).authenticated, false);
  const response = await worker.fetch(new Request("https://jarvis.test/session/revoke", { method: "POST", headers: { Cookie: "__Host-jarvis_device=" + "a".repeat(64) } }), { ...env, DB });
  assert.equal(response.status, 200);
  assert.equal(revoked, true);
  assert.match(response.headers.get("Set-Cookie"), /Max-Age=0/);
});

test("device session migration stores only token hashes and supports expiry and revocation", async () => {
  const sql = await readFile(new URL("../migrations/0009_device_sessions.sql", import.meta.url), "utf8");
  assert.match(sql, /token_hash TEXT PRIMARY KEY/);
  assert.match(sql, /expires_at TEXT NOT NULL/);
  assert.match(sql, /revoked_at TEXT/);
  assert.match(sql, /idx_jarvis_device_sessions_expiry/);
});
