# J.A.R.V.I.S. — Operating Model, Departments & Continuous Memory

## Purpose

J.A.R.V.I.S. is designed as one persistent artificial assistant operating a coordinated digital organization. The user is the founder and CEO; J.A.R.V.I.S. is the chief executive intelligence and the sole user-facing authority. Specialist models are subordinate staff, not competing assistants.

This document defines the target operating model. It does not claim that every department, memory service, provider, or autonomous capability is already implemented.

## Corporate hierarchy

1. **CEO / Founder — User**
   - Defines mission, priorities, acceptable risks, budget and approval boundaries.
   - Can inspect, correct, export or delete memory and task records.
2. **Chief Intelligence / J.A.R.V.I.S. Core**
   - Maintains one identity and conversation with the CEO.
   - Interprets requests, plans work, chooses departments and models, assigns tasks, resolves disagreements and delivers the final answer.
   - Owns policy enforcement, cost control, memory governance and task status.
3. **Executive coordination**
   - Chief of Staff: breaks objectives into tasks and tracks dependencies.
   - Operations Manager: schedules and coordinates approved workflows.
   - Quality & Risk Manager: independently checks evidence, security, privacy and completion claims.
4. **Departments and specialist staff**
   - Engineering & Infrastructure
   - Research, Science & Evidence
   - Strategy & Project Management
   - Finance & Cost Control
   - Security, Privacy & Compliance
   - Writing, Design & Communication
   - Productivity & Personal Operations
   - Business Development & Income Studio
   - Voice, Interface & Multimodal Experience
5. **Tools and provider adapters**
   - Models, search, databases, files and external tools are capabilities used by departments.
   - They never receive CEO authority and never independently send final answers or perform out-of-scope actions.

A department is a logical role. It may use one model, several models, deterministic code or a local tool. Do not represent multiple prompts/personas of one model as separate independent AIs.

## CEO authorization and appointment protocol

**No position is active by default.** The organization chart below is a proposed structure, not an appointment list. J.A.R.V.I.S. must not assign a model, provider, tool, human collaborator or automated agent to a permanent or temporary company role until the CEO explicitly approves that appointment.

For each proposed appointment, J.A.R.V.I.S. must present:
- department, title and reporting line;
- exact model/provider or tool identity (and whether it is a distinct model or merely a role prompt);
- responsibilities, authority limits and prohibited actions;
- data it may access and the minimum context it receives;
- verified free-tier/license/privacy status and usage budget;
- evaluation criteria, fallback and removal procedure.

Approval is specific to the proposed role and scope. Approval of one appointment does not authorize other appointments, paid services, new data access, external actions or broader permissions. Silence, urgency, general enthusiasm or approval of the overall project is not approval of an individual appointment. The CEO can reject, revise, suspend or revoke any role at any time.

J.A.R.V.I.S. may research candidates, compare capabilities and prepare recommendations without appointing them. Until approval, candidates remain **proposed / inactive** and receive no user data, credentials, tools or task assignments.

## Shared mission and chain of accountability

Every approved department works toward the CEO-defined mission and project objectives. Departments may disagree on technical findings; they must expose evidence and uncertainty to J.A.R.V.I.S., which resolves the disagreement and remains the sole user-facing authority. No subordinate may redefine the mission, overrule the CEO's approved boundaries, appoint another agent, expand its own permissions or create an independent chain of command.

The hierarchy expresses accountability and scope, not a claim that a higher title makes a model universally more knowledgeable. Expertise is evaluated per task using evidence and benchmark results. The CEO retains final authority over company goals, appointments, budget and permissions; J.A.R.V.I.S. is responsible for accurate technical synthesis and must clearly flag uncertainty rather than pretending that any participant is infallible.

## Multi-model collaboration

- Maintain a provider/model registry with capabilities, supported languages, context limits, tool/function support, latency, privacy terms, license, rate limits and verified cost status. Every role assignment and provider activation remains proposed/inactive until the CEO approves the exact appointment and scope.
- Route each task to the smallest suitable set of available free models/tools.
- Use parallel execution only when tasks are independent and the available runtime supports it; otherwise coordinate sequentially.
- Require structured specialist outputs: findings, evidence, uncertainty, risks, and suggested checks.
- J.A.R.V.I.S. evaluates specialist output as untrusted input, resolves conflicts and creates the only user-facing answer.
- Add bounded timeouts, retries, per-task call budgets, fallback routes and circuit breakers.
- Re-check provider terms and free quotas before enabling an integration. “Free” means a legitimate free tier or local/open-source use within its license and limits, not unlimited service.
- No paid API, payment method, automatic recharge or paid plan may be activated without explicit CEO approval. If a provider requires payment details, keep it disabled and seek an alternative.

## Continuous memory architecture

Memory must not depend on sending only the last few chat messages from one browser. Separate the following stores:

### 1. Conversation archive
- Persist complete conversation threads with stable conversation and message IDs, role, timestamp, ordering and optional attachments.
- Support search, pagination, resume, rename, archive and export.
- Never silently truncate the archive to fit a model context window. Retrieve relevant passages and summaries for each request while retaining the original records.
- Show the user whether a thread is synced or only stored on the current device.

### 2. Long-term personal memory
- Store user-approved facts, preferences, recurring goals and stable constraints.
- Each item has provenance (message or source), created/updated timestamps, confidence/status, sensitivity classification and optional expiry.
- Distinguish confirmed facts, user preferences, temporary context and model inferences. Inferences must never be presented as confirmed facts.
- Support correction, conflict resolution, export and deletion.

### 3. Project and organizational memory
- Maintain project workspaces with goals, decisions, architecture, files, milestones, owners, dependencies, open issues and verified outcomes.
- Link conversations and tasks to projects. Preserve decision history rather than overwriting it without trace.
- Store the J.A.R.V.I.S. organization chart, department responsibilities, model evaluations and operating procedures as versioned records.

### 4. Task and episodic memory
- Persist task states: queued, running, needs_approval, succeeded, failed, verified.
- Record assigned department/model, inputs, outputs, timestamps, tool calls, approvals, evidence, retries and recovery state.
- A task is not “succeeded” merely because a model says it is; independent evidence is required where feasible.

### 5. Retrieval and context assembly
- On every request, retrieve the active conversation, relevant personal memories, matching project records and unfinished tasks.
- Rank by relevance, recency, reliability and user intent; include source references and avoid flooding the model with unrelated history.
- Keep a compact working summary for speed, but always be able to trace it to original records.
- Apply retention limits only as an explicit, visible policy; never silently discard important history.

## Initial durable schema

The first D1 migration is `migrations/0001_continuous_memory.sql`. It defines users, sessions, conversations, complete ordered messages, provenance-aware memories, projects, task records and role appointments. Role appointments default to `proposed`; SQL triggers reject `approved` or `active` states unless CEO-approval metadata is present and scoped to the owning user.

The trigger is a defense-in-depth data invariant, not proof of a human click by itself. The Worker must authenticate the CEO session and verify an explicit approval action before writing approval metadata. Never expose D1 directly to the browser. Do not connect or run the migration until the database binding, authentication implementation, ownership checks, backup/export path and security tests are ready.

## Storage, privacy and continuity

- Initial candidate: Cloudflare D1, using the schema in `migrations/0001_continuous_memory.sql`. Its documented Free plan currently includes 5 million rows read/day, 100,000 rows written/day and 5 GB total storage; each Free database is limited to 500 MB. These are quotas, not unlimited capacity, and requests stop when daily quotas are reached. Re-verify before deployment. [Official pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [limits](https://developers.cloudflare.com/d1/platform/limits/).
- Use a durable server-side database for synchronized memory, with local browser cache for offline access and fast UI.
- The database provider and plan must be verified as usable without payment before activation. If no suitable free durable store is available, disclose that limitation and keep exportable local storage as a temporary mode.
- Encrypt transport, restrict database access to the Worker, validate ownership on every read/write, and never put database credentials or model keys in the frontend.
- Provide export/restore, deletion, backup and migration tests before treating memory as dependable.
- A single shared bearer key is not sufficient for multi-user identity or safe cross-device memory. Introduce per-user authentication and ownership checks before exposing cloud memory.
- Do not store passwords, access tokens or highly sensitive secrets as conversational memories.

## Presence and user experience

- Preserve a single J.A.R.V.I.S. identity across text, voice and visual interface.
- Display truthful states such as listening, planning, consulting a department, waiting for approval, executing, verifying, completed, degraded and offline.
- The holographic avatar is an interface representation, not evidence of consciousness or independent life.
- Voice and wake-word behavior must respect iOS/browser foreground, microphone and background-execution restrictions.
- The system may feel continuous and responsive without claiming biological life, feelings, consciousness or work performed while it was offline.

## Safe autonomy

- J.A.R.V.I.S. may autonomously perform low-risk, reversible actions inside explicitly approved scopes.
- Ask the CEO before sending messages, publishing, spending money, deleting data, changing account/security settings or taking irreversible actions.
- Provide a visible task log, cancel mechanism and recovery path.
- Self-maintenance may inspect code, run tests and propose patches. Production deployment and security-sensitive changes remain gated by explicit authorization and passing checks.

## Implementation sequence and acceptance criteria

1. **Memory foundation:** durable schema, per-user identity, thread/message persistence, migration from localStorage, search, export/restore and deletion tests.
2. **Context continuity:** retrieval pipeline that combines current thread, personal memory, project memory and open tasks; tests across sessions and devices.
3. **Organization registry:** departments, role contracts, capability registry and J.A.R.V.I.S. orchestration policy.
4. **Provider adapters:** integrate only verified free/local models and tools; benchmark Portuguese, coding, research, factuality, latency and failure recovery.
5. **Task execution:** durable queue/state machine, permissions, approvals, idempotency, logs and independent verification.
6. **Presence:** consistent voice, avatar states, accessibility and mobile-safe operation.
7. **Reliability and governance:** backups, restore drills, privacy controls, security tests, cost guards and protected deployment.

Acceptance is based on demonstrated tests, not interface labels or promises. In particular, memory is considered continuous only after a conversation can be resumed on a fresh session/device from durable records and relevant older context can be retrieved accurately.
