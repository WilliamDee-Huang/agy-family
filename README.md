# agy-family

**Zero-privacy-leak transparent usage dashboard & fair-use budget guardrail for Google One / Antigravity family groups.**

**English** · [简体中文](./README.zh-CN.md)

![agy-family Transparent Family Usage Board Preview](./assets/dashboard-preview.png)

---

## Why `agy-family`?

Google One (AI Pro / AI Ultra) family groups do not provide a native per-member Antigravity usage dashboard or individual quota cap controls. When family members or carpool groups share a plan across **Antigravity Desktop IDE** and **`agy` CLI**:
- Nobody knows who is consuming shared AI Credits or heavy models, leading to unnecessary friction;
- A runaway agent loop can silently exhaust shared capacity before anyone notices;
- Most members use the **Desktop IDE** and will never hand over Google credentials, OAuth tokens, code, or chat transcripts.

`agy-family` solves this with an open-source, self-hosted, zero-privacy-leak architecture:
1. **Desktop IDE Extension (`.vsix`) First + Lightweight CLI**: Members install the extension in Antigravity IDE (or VS Code), paste a one-line `agyfam://join?...` invite code, and are live in 30 seconds — **zero Node setup, zero terminal commands, zero Google OAuth**.
2. **Auditable Privacy Guarantee**: Clients scan local `conversations/*.db` files strictly read-only via bundled WASM SQLite (`sql.js`), extracting **only numeric step metadata** (hour bucket, source, model, token counts, reference USD estimate). **Prompts, replies, file paths, session IDs, and Google credentials never leave the device.** Members can inspect the exact raw JSON payload anytime inside the IDE or via `agy-family audit`.
3. **Public Fair-Use Board + Soft Cap Guardrails**: Normalizes mixed models (e.g., Opus/Neon vs Flash) into comparable API-equivalent USD, displays live status-bar progress inside the IDE, shows gentle **80% / 100%** cap reminders, and optionally sends deduped Webhook alerts (Feishu, DingTalk, WeCom, Telegram, Discord, or Generic JSON).
4. **Shared AI Credits Reconciliation**: Managers can record the real Google One shared AI Credits balance; the board compares real credit drops against total member-reported usage and flags **Unattributed Drops** alongside offline members.
5. **Dual Self-Hosting (Identical SQLite Core)**: Run free on **Cloudflare Workers + D1**, or one-command self-host with **Docker Compose (Node 22 + built-in SQLite, zero runtime npm dependencies)**.

---

## Repository Layout

```text
packages/
├── core/          # Zero-dep read-only SQLite + protobuf usage parser, pricing, hourly buckets, agyfam:// invites
├── server-core/   # Shared Web-Standard Fetch API server + dark/light zh/en Dashboard UI + Admin Console + Webhooks
├── worker/        # Cloudflare Workers + D1 adapter (free-tier serverless deployment)
├── server-node/   # Zero-dep Node.js >=22.13 built-in node:sqlite server for Docker & self-hosting
├── extension/     # Cross-platform Antigravity IDE / VS Code extension (bundled WASM sql.js -> .vsix)
└── cli/           # Lightweight zero-dep CLI (join, sync --dry-run, audit, status, leave, serve)
```

---

## 1. Manager Deployment (Choose Either)

### Option A: Cloudflare Workers + D1 (Recommended · Free Tier)

```sh
git clone https://github.com/xy-tuoren/agy-family.git
cd agy-family/packages/worker

# 1. Create a free D1 database and paste its database_id into wrangler.toml
npx wrangler d1 create agy-family-db

# 2. Apply schema migration
npx wrangler d1 migrations apply agy-family-db --remote

# 3. Set your Manager Admin Key (used to unlock the Manager Console)
npx wrangler secret put AGY_FAMILY_ADMIN_KEY

# 4. Deploy!
npx wrangler deploy
```

### Option B: Docker Compose (Node 22 + Built-in SQLite)

```sh
git clone https://github.com/xy-tuoren/agy-family.git
cd agy-family

cp .env.example .env
# Edit .env and set a strong AGY_FAMILY_ADMIN_KEY (and PUBLIC_BASE_URL if behind HTTPS)
docker compose up -d
```

Open `http://<your-host>:8787`, click **Manager**, unlock with `AGY_FAMILY_ADMIN_KEY`, create member slots, and send each member their personal `agyfam://join?...` invite code.

### Quick Local Run

```sh
AGY_FAMILY_ADMIN_KEY=my-secret npm run serve
# Open http://127.0.0.1:8787
```

---

## 2. Member Onboarding (30 Seconds)

### Desktop IDE Members (Recommended)
1. Install `agy-family-0.1.0.vsix` in Antigravity IDE / VS Code (`Extensions: Install from VSIX...`).
2. Click **`Join agy-family`** in the bottom-right status bar.
3. Paste your personal `agyfam://join?d=...` invite code. Done!

Click the status bar anytime to open the public board, trigger a manual sync, or run **Inspect Last Sync Payload (Privacy Audit)**. Member tokens are stored encrypted in VS Code `SecretStorage`.

### CLI Members

```sh
# Preview exact sanitized JSON locally before joining (zero network calls)
node packages/cli/bin/agy-family.mjs sync --dry-run

# Join and sync
node packages/cli/bin/agy-family.mjs join "agyfam://join?d=..."

# Continuous sync / inspect last sent JSON / view board in terminal
node packages/cli/bin/agy-family.mjs sync --watch
node packages/cli/bin/agy-family.mjs audit
node packages/cli/bin/agy-family.mjs status
```

---

## Development & Packaging

```sh
# Run unit + integration + D1 adapter + WASM sql.js tests
npm test

# Build & package the cross-platform IDE extension (.vsix)
cd packages/extension && npm install && cd ../..
npm run package:vsix
```

## License

MIT
