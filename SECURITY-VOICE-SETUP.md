# J.A.R.V.I.S. — final security and voice activation

## What is already prepared in code

- The J.A.R.V.I.S. web app is mirrored in `public/` and served from the same Cloudflare Worker origin as its API.
- The hosted build uses same-origin API requests and hides the legacy bearer-key field.
- The Worker validates Cloudflare Access JWT signatures, issuer, audience, expiry, and subject when Access mode is configured. If `CF_ACCESS_OWNER_EMAIL` is set, it also requires the JWT email to match that exact owner address. In Access mode, an invalid/missing Access JWT is rejected and the legacy bearer key is **not** accepted as a fallback.
- The voice session has a five-minute idle timeout and a thirty-minute hard limit. Speech and transcription requests are abortable and time-bounded; backgrounding, freezing, page exit, and manual exit all stop the microphone and cancel active voice requests.
- Deepgram zero-data-retention is enabled by default for both speech recognition and synthesis using `mip_opt_out=true`. Set `DEEPGRAM_ZERO_RETENTION=false` only if you explicitly want to re-enable Deepgram's Model Improvement Program. Deepgram's March 2026 pricing update states that opting in or out no longer changes Pay-as-you-Go or Growth rates.
- Until Access is configured, the existing GitHub Pages app and bearer-key flow remain available as a compatibility path.
- D1 conversation titles, message bodies, profile facts, and notes are encrypted with AES-256-GCM before new writes. The authenticated `/memory/encrypt-legacy` endpoint migrates older plaintext rows in bounded batches; the app starts this migration automatically after owner authentication.
- The hosted document loads its application logic and stylesheet from same-origin static assets. The Worker applies a restrictive Content Security Policy that disallows inline scripts; the existing inline style attributes remain allowed for the current visual layout.
- The archive encryption key is derived from the server-side `JARVIS_ACCESS_KEY`. Do not rotate that secret without first planning a data-key migration; old encrypted records would otherwise become unreadable.
- Static app responses receive security headers.
- Deepgram Nova-3 transcription and Flux TTS routes are implemented. The Flux voice selected is `flux-renato-pt`.

## One-time Cloudflare Access setup

1. In Cloudflare Dashboard, open **Workers & Pages → jarvis-core-api → Access**.
2. Choose **Protect this Worker behind Access**. If prompted, enable Cloudflare Zero Trust first.
3. Create an allow policy that includes only the owner's exact email address. Use the One-time PIN email identity provider if that is the preferred login method. Set a reasonable session duration (for example, 7 days).
4. In **Zero Trust → Access → Applications**, open the application and copy its **Application Audience (AUD) Tag**.
5. In **Workers & Pages → jarvis-core-api → Settings → Variables and Secrets**, add these plain-text variables:
   - `CF_ACCESS_TEAM_DOMAIN`: the team hostname, e.g. `your-team.cloudflareaccess.com` (hostname only; no path).
   - `CF_ACCESS_AUD`: the application's audience tag.
   - `CF_ACCESS_OWNER_EMAIL`: the exact email address allowed to use J.A.R.V.I.S. This adds an independent owner check inside the Worker, even if the Access policy is accidentally broadened.
6. Set the Access session duration to a practical value such as 7 days so the user does not authenticate for every message. The Access cookie maintains the session; the app does not store or ask for the technical API key.
7. Redeploy the Worker after setting the variables. The Access policy must cover the Worker itself, not just one URL, so its `workers.dev` host and future routes remain protected.

After the Access application and its two Worker variables are configured, open:

`https://jarvis-core-api.felipepassos018.workers.dev/`

The Cloudflare sign-in happens before the app loads. The app no longer asks for the technical bearer key. Requests are authenticated using the signed Access assertion added by Cloudflare at the edge. The GitHub Pages URL remains the compatibility build until this setup is complete; then use the Worker URL as the primary app.

## One-time Deepgram setup

1. Create/sign in to a Deepgram account at https://console.deepgram.com/.
2. Open the automatically created project, then **Settings → API Keys → Create a New API Key**.
3. Give the key a clear label such as `jarvis-production`. Use the minimum project role that supports Speech-to-Text and Text-to-Speech; do not use an account-wide administrator key if a project key is sufficient.
4. Copy the key once. Deepgram does not show the secret again.
5. In Cloudflare **Workers & Pages → jarvis-core-api → Settings → Variables and Secrets**, add a **Secret** named exactly `DEEPGRAM_API_KEY` and paste the key there. Never paste it into GitHub source files, the app, or a chat.
6. Save and redeploy.
7. Zero-retention is already on by default. You do not need to add a variable. The Worker sends `mip_opt_out=true` for transcription and synthesis. If you ever explicitly want to opt back into model improvement, set the plain-text variable `DEEPGRAM_ZERO_RETENTION=false`. The public `/health` endpoint should then report `ptBrVoiceConfigured: true` without revealing the key.

The Worker uses:
- STT: Deepgram Nova-3, Brazilian Portuguese, through `api.us.deepgram.com`.
- TTS: Deepgram Flux `flux-renato-pt`, Brazilian male voice, through `api.us.deepgram.com`.
- The regional endpoint pins processing to the United States and has the same published pricing as the global endpoint. Combined with the default MIP opt-out, audio, transcripts, text, and generated audio are retained only as long as processing requires; Deepgram retains request metadata and usage logs for 90 days.

## Verification checklist

- Cloudflare Access protects the entire Worker.
- Only the owner's email is allowed by the Access policy.
- `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD` are set.
- Opening the Worker URL redirects to Cloudflare sign-in and then loads the J.A.R.V.I.S. presence interface.
- The app can send a chat request and restore/sync D1 memory without any bearer key typed into the app.
- `DEEPGRAM_API_KEY` exists only as a Cloudflare Worker secret.
- `CF_ACCESS_OWNER_EMAIL` is set to the one permitted account.
- `/health` reports Portuguese neural voice configured and `deepgramZeroRetentionEnabled: true`.
- A short microphone recording is transcribed and a spoken reply is returned through Flux TTS.

## Privacy boundary

AES-256-GCM protects the D1 archive against a database-only disclosure when the Worker secret remains private. It does not provide end-to-end encryption against a compromised Cloudflare account, Worker runtime, or an authorized owner session. Cloudflare Access restricts who can reach the app; it does not make the provider unable to process requests. Do not send passwords, payment data, or other secrets in ordinary conversation.
