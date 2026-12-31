import { decryptTaskValue, encryptTaskValue } from "./agent-runtime.js";
import { assertCEOAuthority } from "./ceo-governance.js";

const PUSH_SUBJECT = "https://jarvis-core-api.felipepassos018.workers.dev/";
const ALLOWED_PUSH_HOSTS = new Set([
  "web.push.apple.com",
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com"
]);

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replaceAll("+", "-").replaceAll("/", "_");
}

function safePushEndpoint(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Push endpoint inválido."); }
  if (url.protocol !== "https:" || !(ALLOWED_PUSH_HOSTS.has(url.hostname) || url.hostname.endsWith(".push.apple.com"))) {
    throw new Error("Provedor de notificações não permitido.");
  }
  return url;
}

async function ensureVapidKeys(env) {
  const existing = await env.DB.prepare("SELECT public_key, private_key FROM jarvis_push_config WHERE id = 'vapid'").first();
  if (existing) return { publicKey: existing.public_key, privateJwk: JSON.parse(await decryptTaskValue(existing.private_key, env)) };
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicKey = base64Url(publicRaw);
  const encryptedPrivate = await encryptTaskValue(JSON.stringify(privateJwk), env);
  await env.DB.prepare("INSERT INTO jarvis_push_config (id, public_key, private_key, created_at) VALUES ('vapid', ?, ?, ?) ON CONFLICT(id) DO NOTHING")
    .bind(publicKey, encryptedPrivate, new Date().toISOString()).run();
  const saved = await env.DB.prepare("SELECT public_key, private_key FROM jarvis_push_config WHERE id = 'vapid'").first();
  if (!saved) throw new Error("Não foi possível persistir as chaves VAPID.");
  return { publicKey: saved.public_key, privateJwk: JSON.parse(await decryptTaskValue(saved.private_key, env)) };
}

async function vapidAuthorization(env, audience) {
  const keys = await ensureVapidKeys(env);
  const privateKey = await crypto.subtle.importKey("jwk", keys.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = base64Url(new TextEncoder().encode(JSON.stringify({ aud: audience, exp: now + 12 * 60 * 60, sub: PUSH_SUBJECT })));
  const unsigned = header + "." + claims;
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, new TextEncoder().encode(unsigned)));
  return { token: unsigned + "." + base64Url(signature), publicKey: keys.publicKey };
}

export async function getVapidPublicKey(env) {
  const keys = await ensureVapidKeys(env);
  return { publicKey: keys.publicKey };
}

export async function savePushSubscription(env, subscription) {
  if (!subscription || typeof subscription.endpoint !== "string" || !subscription.keys || typeof subscription.keys.p256dh !== "string" || typeof subscription.keys.auth !== "string") {
    throw new Error("Assinatura Web Push incompleta.");
  }
  const endpoint = safePushEndpoint(subscription.endpoint);
  if (subscription.endpoint.length > 4096 || subscription.keys.p256dh.length > 256 || subscription.keys.auth.length > 256) throw new Error("Assinatura Web Push excede o limite permitido.");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint.href)));
  const endpointHash = [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
  const encrypted = await encryptTaskValue(JSON.stringify(subscription), env);
  const now = new Date().toISOString();
  await env.DB.prepare("INSERT INTO jarvis_push_subscriptions (id, endpoint_hash, subscription, created_at, updated_at, last_error) VALUES (?, ?, ?, ?, ?, NULL) ON CONFLICT(endpoint_hash) DO UPDATE SET subscription = excluded.subscription, updated_at = excluded.updated_at, last_error = NULL")
    .bind(crypto.randomUUID(), endpointHash, encrypted, now, now).run();
  return { subscribed: true };
}

export async function getNotificationStatus(env) {
  const result = await env.DB.prepare("SELECT COUNT(*) AS count FROM jarvis_push_subscriptions").first();
  return { enabled: Number(result?.count || 0) > 0, subscriptions: Number(result?.count || 0), provider: "web-push-vapid" };
}

export async function listApprovals(env) {
  const result = await env.DB.prepare("SELECT id, department_id, task_id, payload, status, created_at, updated_at, decided_at FROM jarvis_approvals ORDER BY created_at DESC LIMIT 50").all();
  return Promise.all((result.results || []).map(async row => ({
    id: row.id,
    departmentId: row.department_id,
    taskId: row.task_id,
    ...JSON.parse(await decryptTaskValue(row.payload, env)),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    decidedAt: row.decided_at
  })));
}

export async function decideApproval(env, id, decision, note = "", actor = "") {
  assertCEOAuthority(actor, "decide_approval");
  if (typeof id !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(id)) throw new Error("Identificador de aprovação inválido.");
  if (!["approved", "rejected"].includes(decision)) throw new Error("Decisão inválida.");
  if (typeof note !== "string" || note.length > 500) throw new Error("Observação excede 500 caracteres.");
  const existing = await env.DB.prepare("SELECT id, status FROM jarvis_approvals WHERE id = ?").bind(id).first();
  if (!existing) return { updated: false, reason: "not-found" };
  if (existing.status !== "pending") return { updated: false, reason: "already-decided", status: existing.status };
  const encryptedNote = note.trim() ? await encryptTaskValue(note.trim(), env) : null;
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE jarvis_approvals SET status = ?, decision_note = ?, decided_at = ?, updated_at = ? WHERE id = ? AND status = 'pending'")
    .bind(decision, encryptedNote, now, now, id).run();
  return { updated: true, status: decision, decidedAt: now };
}

export async function createApprovalFromOutput(env, departmentId, taskId, output) {
  const text = String(output || "");
  const marker = "[[JARVIS_APPROVAL_REQUEST]]";
  const markerIndex = text.indexOf(marker);
  if (markerIndex < 0) return null;
  const jsonLine = text.slice(markerIndex + marker.length).split(/\r?\n/, 1)[0].trim();
  if (!jsonLine.startsWith("{")) return null;
  let payload;
  try { payload = JSON.parse(jsonLine); } catch { return null; }
  const title = typeof payload.title === "string" ? payload.title.trim().slice(0, 120) : "";
  const summary = typeof payload.summary === "string" ? payload.summary.trim().slice(0, 600) : "";
  const actionKind = typeof payload.actionKind === "string" ? payload.actionKind.trim().slice(0, 60) : "";
  const details = typeof payload.details === "string" ? payload.details.trim().slice(0, 3000) : "";
  if (!title || !summary || !actionKind || !details) return null;
  const normalized = { title, summary, actionKind, details };
  const encrypted = await encryptTaskValue(JSON.stringify(normalized), env);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare("INSERT INTO jarvis_approvals (id, department_id, task_id, payload, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'pending', ?, ?) ON CONFLICT(task_id) DO NOTHING")
    .bind(id, departmentId, taskId, encrypted, now, now).run();
  const saved = await env.DB.prepare("SELECT id FROM jarvis_approvals WHERE task_id = ?").bind(taskId).first();
  if (!saved) return null;
  const push = await sendApprovalPush(env);
  return { id: saved.id, push };
}

async function sendApprovalPush(env) {
  const rows = await env.DB.prepare("SELECT id, subscription FROM jarvis_push_subscriptions").all();
  let sent = 0;
  let removed = 0;
  for (const row of rows.results || []) {
    try {
      const subscription = JSON.parse(await decryptTaskValue(row.subscription, env));
      const endpoint = safePushEndpoint(subscription.endpoint);
      const auth = await vapidAuthorization(env, endpoint.origin);
      const response = await fetch(endpoint.href, {
        method: "POST",
        headers: {
          Authorization: "vapid t=" + auth.token + ", k=" + auth.publicKey,
          TTL: "60",
          Urgency: "high",
          "Crypto-Key": "p256ecdsa=" + auth.publicKey
        }
      });
      if (response.status === 404 || response.status === 410) {
        await env.DB.prepare("DELETE FROM jarvis_push_subscriptions WHERE id = ?").bind(row.id).run();
        removed++;
      } else if (response.ok || response.status === 201 || response.status === 202) {
        await env.DB.prepare("UPDATE jarvis_push_subscriptions SET last_used_at = ?, last_error = NULL WHERE id = ?").bind(new Date().toISOString(), row.id).run();
        sent++;
      } else {
        await env.DB.prepare("UPDATE jarvis_push_subscriptions SET last_error = ? WHERE id = ?").bind("Push service returned HTTP " + response.status, row.id).run();
      }
    } catch (error) {
      console.error("JARVIS push delivery failed:", String(error?.message || error).slice(0, 120));
      await env.DB.prepare("UPDATE jarvis_push_subscriptions SET last_error = ? WHERE id = ?").bind("Delivery failed; check provider response.", row.id).run();
    }
  }
  return { sent, removed, attempted: (rows.results || []).length };
}


/** Notify the owner that a durable mission has completed. */
export async function sendMissionUpdatePush(env) {
  return sendApprovalPush(env);
}
