import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { handleWhatsAppWebhook } from "../cloudflare/whatsapp-webhook.js";
const secret = "unit-test-secret";
test("verifies Meta webhook subscription challenge", async () => {
  const req = new Request("https://worker.example/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=12345");
  const res = await handleWhatsAppWebhook(req, { WHATSAPP_VERIFY_TOKEN: "verify-me" });
  assert.equal(res.status, 200); assert.equal(await res.text(), "12345");
});
test("rejects an incorrect verification token", async () => {
  const req = new Request("https://worker.example/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345");
  assert.equal((await handleWhatsAppWebhook(req, { WHATSAPP_VERIFY_TOKEN: "verify-me" })).status, 403);
});
test("accepts signed events without sending messages or storing data", async () => {
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [{ changes: [{ value: { messages: [{ id: "wamid.test" }], statuses: [{ id: "wamid.test", status: "delivered" }] } }] }] });
  const signature = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  const req = new Request("https://worker.example/webhooks/whatsapp", { method: "POST", headers: { "X-Hub-Signature-256": signature }, body });
  const res = await handleWhatsAppWebhook(req, { WHATSAPP_APP_SECRET: secret });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { received: true, automation: "disabled", inboundMessages: 1, statusUpdates: 1 });
});
test("rejects invalid signatures", async () => {
  const req = new Request("https://worker.example/webhooks/whatsapp", { method: "POST", headers: { "X-Hub-Signature-256": "sha256=" + "0".repeat(64) }, body: JSON.stringify({ object: "whatsapp_business_account", entry: [] }) });
  assert.equal((await handleWhatsAppWebhook(req, { WHATSAPP_APP_SECRET: secret })).status, 401);
});
test("requires a configured app secret", async () => {
  const req = new Request("https://worker.example/webhooks/whatsapp", { method: "POST", body: "{}" });
  assert.equal((await handleWhatsAppWebhook(req, {})).status, 503);
});
