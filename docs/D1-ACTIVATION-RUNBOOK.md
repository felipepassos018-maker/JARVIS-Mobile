# J.A.R.V.I.S. D1 activation runbook

## Current verified state

- The Worker currently has no `DB` binding.
- `/health` therefore reports `persistentMemoryConfigured: false` and `memoryProvider: local-browser-only`.
- The schema is prepared in `migrations/0001_continuous_memory.sql`, but it has **not** been applied to a remote database.
- No user accounts, sessions, cloud conversations, or cloud memories are active yet.

## Required Cloudflare resource

Create one Cloudflare D1 database named `jarvis-memory` in the same Cloudflare account as the `jarvis-core-api` Worker. Keep it in the default production environment; do not create a paid service or enable a paid plan for this step.

The database creation returns a database UUID. That UUID is an identifier, not a password; it belongs in Wrangler configuration, not in chat.

## Required API token scope

The GitHub Actions secret `CLOUDFLARE_API_TOKEN` must be able to deploy Workers and manage/apply D1 migrations for this account. The existing token was originally created for Workers Scripts edit only, so it may not have the D1 permissions needed. If Cloudflare rejects D1 operations, edit or replace that token with the minimum D1 edit permission plus the existing Workers deploy permission. Keep the token in GitHub repository Actions secrets only. Never paste it into an issue, commit, source file, or chat.

## Repository wiring after the database exists

Add this object to the top-level `d1_databases` array in `wrangler.jsonc`:

```json
{
  "binding": "DB",
  "database_name": "jarvis-memory",
  "database_id": "REPLACE_WITH_THE_REAL_DATABASE_UUID",
  "migrations_dir": "migrations"
}
```

Do not commit a placeholder UUID. The binding name must remain exactly `DB`, because the Worker checks `env.DB`.

Then apply the migration remotely from the repository root:

```bash
npx wrangler d1 migrations apply jarvis-memory --remote --config wrangler.jsonc
```

Deploy the Worker and verify `/health` reports `persistentMemoryConfigured: true` and `memoryProvider: "cloudflare-d1"`.

## Security gate before enabling account endpoints

Do not expose registration, login, session, conversation, or memory endpoints until all of the following are implemented and tested:

1. Password hashing with a reviewed, Web-Crypto-compatible KDF and per-user salt.
2. High-entropy session tokens; store only token hashes in D1.
3. Session expiry, revocation, rate limiting, and constant-time credential checks where applicable.
4. Per-user authorization on every conversation and memory query (never trust a client-supplied user ID).
5. Strict input limits, origin checks, audit-safe errors, and no secrets in model prompts or logs.
6. Tests for cross-user isolation, expired/revoked sessions, SQL constraints, and data deletion.

The schema alone does not implement any of these controls. Do not describe persistent memory as active until the database is bound, migration is applied, authenticated APIs are implemented, and an end-to-end cross-session test passes.
