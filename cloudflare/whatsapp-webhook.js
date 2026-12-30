const encoder = new TextEncoder();
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
async function validSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret || !signatureHeader || !/^sha256=[a-f0-9]{64}$/i.test(signatureHeader)) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(appSecret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const signature = Uint8Array.from(signatureHeader.slice(7).match(/.{2}/g), byte => Number.parseInt(byte, 16));
  return crypto.subtle.verify("HMAC", key, signature, rawBody);
}
function countEvents(payload) {
  let inboundMessages = 0;
  let statusUpdates = 0;
  for (const entry of Array.isArray(payload.entry) ? payload.entry : []) {
    for (const change of Array.isArray(entry.changes) ? entry.changes : []) {
      const value = change?.value || {};
      inboundMessages += Array.isArray(value.messages) ? value.messages.length : 0;
      statusUpdates += Array.isArray(value.statuses) ? value.statuses.length : 0;
    }
  }
  return { inboundMessages, statusUpdates };
}
export async function handleWhatsAppWebhook(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    if (mode !== "subscribe" || !env.WHATSAPP_VERIFY_TOKEN || token !== env.WHATSAPP_VERIFY_TOKEN || !challenge) return new Response("Webhook verification failed", { status: 403 });
    return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!env.WHATSAPP_APP_SECRET) return json({ error: "Webhook signature verification is not configured" }, 503);
  const rawBody = await request.arrayBuffer();
  if (rawBody.byteLength > 1_000_000) return json({ error: "Payload too large" }, 413);
  const signature = request.headers.get("X-Hub-Signature-256") || "";
  if (!await validSignature(rawBody, signature, env.WHATSAPP_APP_SECRET)) return json({ error: "Invalid webhook signature" }, 401);
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(rawBody)); }
  catch { return json({ error: "Invalid JSON payload" }, 400); }
  if (payload?.object !== "whatsapp_business_account") return json({ error: "Unsupported webhook object" }, 400);
  const counts = countEvents(payload);
  // Receive-only by design: no AI calls, outbound messages, paid services, or customer-data storage.
  return json({ received: true, automation: "disabled", ...counts });
}
