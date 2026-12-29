# J.A.R.V.I.S. D1 activation and operations

## Current implementation

- Production Worker: `jarvis-core-api`.
- D1 database: `jarvis-memory`, bound to the Worker as `env.DB`.
- Migration `0001_continuous_memory.sql` created the broader application schema.
- Migration `0002_owner_conversation_archive.sql` created the live conversation archive tables `jarvis_conversations` and `jarvis_messages`.
- Migration `0003_profile_memory.sql` creates `jarvis_profile_memory` for the single owner's durable facts and notes.
- GitHub Actions applies pending D1 migrations before each Worker deployment.
- `GET /health` checks that both conversation tables exist in D1 before reporting persistent memory as ready. It does not perform a test write/read of a conversation row.

## Conversation API

The current mobile app uses two endpoints, both protected by the existing server-side `JARVIS_ACCESS_KEY` bearer secret:

- `GET /memory`: returns the most recently updated conversation and its messages.
- `GET /memory?conversationId=<uuid>`: returns one conversation and its messages.
- `POST /memory`: synchronizes up to 40 user/assistant messages for a UUID conversation. The Worker derives the owner scope from the single-owner deployment; it does not accept a client-supplied user ID.
- `GET /memory/profile`: retrieves the owner's facts and notes.
- `POST /memory/profile`: replaces the owner's validated facts and notes snapshot (up to 20 facts, 100 notes, and 24 KB combined).

The app keeps the access key in the password input for the current page session, restores the latest remote conversation and profile memory when the key is entered, and synchronizes conversations after assistant replies and profile memory after fact/note changes.

## Important scope and security limitations

This is a **single-owner archive protected by a shared bearer secret**, not a multi-user identity system. It does not yet implement account registration, password login, per-user sessions, per-user isolation, token rotation/revocation, or rate limiting. Anyone who obtains the bearer secret can access the archive. Keep the secret only in the Cloudflare Worker secret configuration and the private user session; never commit or paste it into issues, logs, source code, or chat.

Do not enable public sign-up or expose the archive to additional users until a reviewed owner-authentication/session design, rate limiting, revocation, and isolation tests are complete. Do not put secrets or credentials into conversation memory.

## What is and is not persisted

- Conversation messages (user and assistant roles) are synchronized to D1.
- The browser still keeps a local copy for immediate rendering and offline continuity.
- User facts and notes are synchronized to D1 through the profile-memory endpoint when the private key is active. Browser `localStorage` remains a local cache/fallback.
- Existing browser history is uploaded when the user enters the access key and no remote archive exists, or after the next saved reply.
- The archive currently restores the most recently updated conversation; a conversation list/search interface is not yet implemented.

## Deployment and verification

The repository workflow runs:

```bash
npx wrangler d1 migrations apply jarvis-memory --remote --config wrangler.jsonc
npx wrangler deploy --config wrangler.jsonc
```

Verify the GitHub Actions migration and deploy jobs succeed. Then verify `/health` reports `d1BindingConfigured: true`, `persistentMemoryConfigured: true`, and `memoryPersistenceStatus: "owner-conversation-api-ready"`.

Automated Worker tests cover authentication, UUID validation, input roles, batched D1 writes, and empty archive reads. A true production end-to-end persistence check still requires an authenticated browser session: send a message, close/reopen the app, enter the same access key, and confirm the conversation is restored from D1.
