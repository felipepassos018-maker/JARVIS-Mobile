import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { seedWeeklyRevenueMission, weeklyMissionKey } from "../cloudflare/proactive-planner.js";

test("weekly mission key is stable within an ISO week and changes at the next week", () => {
  assert.equal(weeklyMissionKey(new Date("2026-12-28T12:00:00Z")), weeklyMissionKey(new Date("2027-01-03T12:00:00Z")));
  assert.notEqual(weeklyMissionKey(new Date("2027-01-03T12:00:00Z")), weeklyMissionKey(new Date("2027-01-04T12:00:00Z")));
});

test("proactive planner is idle when durable storage is unavailable", async () => {
  assert.deepEqual(await seedWeeklyRevenueMission({}), { status: "database-unavailable" });
});

test("proactive planner creates one three-stage revenue mission and deduplicates retries", async () => {
  let created = false;
  let batched = 0;
  const env = {
    JARVIS_ACCESS_KEY: "test-only-archive-key",
    DB: {
      prepare(sql) {
        return {
          bind(...values) {
            return {
              first: async () => created ? { id: "mission-existing", status: "planned" } : null,
              run: async () => ({ success: true, sql, values })
            };
          }
        };
      },
      async batch(statements) {
        batched = statements.length;
        created = true;
        return [];
      }
    }
  };
  const now = new Date("2026-12-30T12:00:00Z");
  const first = await seedWeeklyRevenueMission(env, now);
  assert.equal(first.status, "created");
  assert.equal(batched, 4);
  const second = await seedWeeklyRevenueMission(env, now);
  assert.equal(second.status, "already-seeded");
  assert.equal(second.missionId, "mission-existing");
  assert.equal(batched, 4);
});

test("weekly mission remains research-only and bounded by the approved offer", async () => {
  const source = await readFile(new URL("../cloudflare/proactive-planner.js", import.meta.url), "utf8");
  assert.match(source, /Osasco, Carapicuíba e Barueri/);
  assert.match(source, /cinco legendas por R\$40/);
  assert.match(source, /PIX antecipado/);
  assert.match(source, /Nenhuma mensagem será enviada/);
  assert.match(source, /não envie mensagens/);
  assert.match(source, /não envie/);
});

test("scheduled worker seeds the weekly mission before advancing the existing mission queue", async () => {
  const worker = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
  assert.match(worker, /import \{ seedWeeklyRevenueMission \} from "\.\/proactive-planner\.js"/);
  assert.match(worker, /await seedWeeklyRevenueMission\(env\);\s*await runMissionCycle\(env\)/);
  assert.match(worker, /await runAgentCycle\(env, \{ maxConcurrency: 1 \}\)/);
});
