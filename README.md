# agy-family

**Zero-privacy-leak transparent usage dashboard & fair-use budget guardrail for Google One / Antigravity family groups.**

**English** · [简体中文](./README.zh-CN.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

![agy-family Transparent Family Usage Board Preview](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/dashboard-preview.png)

---

## Why `agy-family`?

Google One (AI Pro / AI Ultra) family groups (1 family manager + up to 5 family members, 6 total) do not provide a native per-member Antigravity usage dashboard or individual quota cap controls. When family members share a plan across **Antigravity Desktop IDE** and **`agy` CLI**:
- Nobody knows who is consuming shared AI Credits or heavy models, leading to unnecessary friction;
- A runaway agent loop can silently exhaust shared capacity before anyone notices;
- Most members use the **Desktop IDE** and will never hand over Google credentials, OAuth tokens, code, or chat transcripts.

`agy-family` solves this with an open-source, self-hosted, zero-privacy-leak architecture:
1. **Desktop IDE Extension (`.vsix`) First + Lightweight CLI**: Members install the bilingual (`zh` / `en`) extension in Antigravity IDE (or VS Code), paste a one-line `agyfam://join?...` invite code (which also auto-carries optional board view keys), and are live in 30 seconds — **zero Node setup, zero terminal commands, zero Google OAuth**.
2. **Auditable Privacy Guarantee + Live SQLite WAL Scanning**: Clients scan local `conversations/*.db` **plus active `.db-wal` transaction frames** strictly read-only, extracting **only numeric step metadata** (hour bucket, source, model, token counts, reference USD estimate). **Prompts, replies, file paths, session IDs, and Google credentials never leave the device.** Members can inspect the exact raw JSON payload anytime inside the IDE or via `agy-family audit`.
3. **Percentage-First Fair-Use Board + `/family` Zero-Token Command + CSV Settlement**: Evaluates members primarily by **usage percentage (`%`) vs. allocated family quota share (`%`)** (auto-equal split by default, or custom per-member `%`, plus optional monthly AI Pro `1,000` / AI Ultra `25,000` Credits pool progress), with API-equivalent USD (`$`) shown quietly as secondary reference; includes a zero-token `/family` slash command in both Antigravity IDE & `agy` CLI, expandable 7-day trends & cache hit efficiency, 1-click UTF-8 CSV export, and deduped Webhook alerts (Feishu, DingTalk, WeCom, Telegram, Discord, or Generic JSON).
4. **Anti-Tamper Guardrails, Optional SHA-256 Family Email Binding & Shared AI Credits Reconciliation**: Optionally bind each member's Google Family email (**stored only as SHA-256 hash** — plaintext emails never leave the client or appear on `/api/board`) so switching to a personal/work Google account automatically excludes non-family deltas (`非家庭组号 · 免计`); enforces a server-side **monotonic high-water mark (`MAX()`)**, tracks zero-PII local odometers (`dbFiles`, `allTimeSteps`, `allTimeTokens`), runs a **6-hour Cron offline check**, and flags **Unattributed Shared Credits Drops** alongside **offline**, **non-family paused**, and **Ghost Online** members.
5. **Free-Tier-Friendly Dual Self-Hosting**: Clients perform **delta-bucket sync** (`--full` optional), paired with **Cloudflare D1 `batch()` / SQLite transactional writes** and per-isolate schema caching — cutting Cloudflare D1 writes by **98%+** while running identically on **Cloudflare Workers + D1** or **Docker Compose (Node 22 + built-in SQLite)**.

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

## 1. One Standalone CLI for Hosting, Master Quota & Joining (Zero External Dependencies)

Install `agy-family` once — the same self-contained CLI handles **hosting**, **live master subscription quota sync**, **passwordless browser access**, and **joining a family board** (zero `git clone`, zero external tools required):

```sh
npm i -g agy-family
```

- **Host your own board on Cloudflare Workers + D1 (free tier, 1 command)** — auto-provisions D1, applies migrations, enables `cli-only` private mode by default, generates `AGY_FAMILY_ADMIN_KEY`, syncs live `models.dev` 3-tier pricing, and with `--self` joins you automatically:
  ```sh
  agy-family deploy --self --member "Owner" --email "master@gmail.com" --daemon
  ```
- **Bind the Master Account for live 5h / weekly subscription quota sync** (built-in official `statusLine` passive tap — zero external tools, zero OAuth secrets, transparently chains any existing status line):
  ```sh
  agy-family master bind --daemon
  ```
- **Open the web board passwordlessly** (60s one-time ticket -> 7-day `HttpOnly` cookie; manager machines auto-unlock Admin Console):
  ```sh
  agy-family open                        # Open active hosted or joined family group board
  agy-family open <group-name|index>     # Open a specific hosted board when managing multiple family groups
  agy-family open --joined               # Open your joined family group board explicitly
  agy-family open --link                 # Print a 5-minute single-use link for mobile
  ```
- **Overview all family groups, accounts & switch hosts**:
  ```sh
  agy-family ls                                                      # List all hosted & joined family groups, URLs, members & active account (also `/family ls`)
  agy-family host use <group-name|index>                             # Switch active hosted family group
  agy-family invite "Alice" --email "alice@gmail.com" --quota 20     # Prints ready-to-paste join command (optional `--group <name>`)
  npm i -g agy-family@latest && agy-family deploy                    # Idempotent zero-downtime upgrade
  ```
- **Join someone's family board & view dashboard** (works for both Antigravity Desktop IDE & `agy` CLI):
  ```sh
  agy-family join "agyfam://join?d=..." --daemon
  agy-family open
  ```
- **Self-host locally or on any VPS (built-in Node SQLite)**:
  ```sh
  agy-family serve --port 8787
  ```

---

## 2. Alternative Manager Deployment Options

### Option A: 1-Click Browser Deploy to Cloudflare Workers + D1 (Zero CLI)

Click the button below — Cloudflare automatically forks the template, provisions a brand-new free D1 database, prompts you for `AGY_FAMILY_ADMIN_KEY`, and deploys (tables auto-initialize on first request):

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

Already deployed via the button? Link it to your local CLI with `agy-family host link --url https://your-board.workers.dev --admin-key adm_...` so you can run `agy-family invite` and `agy-family deploy` upgrades from your terminal.

### Option B: One-Line Docker Deploy (Prebuilt Multi-Arch GHCR Image · No `git clone`)

```sh
curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/docker-deploy.sh | bash
```

The script generates a strong random `AGY_FAMILY_ADMIN_KEY`, writes `~/agy-family/.env` (`0600`), pulls the multi-arch `ghcr.io/xy-tuoren/agy-family:latest` (`amd64` / `arm64`) image, starts the container, verifies `/health`, and prints your Board URL and Admin Key.

Or run directly with a single `docker run`:

```sh
docker run -d --name agy-family --restart unless-stopped \
  -p 8787:8787 \
  -e AGY_FAMILY_ADMIN_KEY="replace-with-strong-secret" \
  -e BOARD_TITLE="Antigravity Family Board" \
  -v agy_family_data:/data \
  ghcr.io/xy-tuoren/agy-family:latest
```

Open your Board URL, click **Manager**, unlock with `AGY_FAMILY_ADMIN_KEY`, create member slots, and send each member their personal `agyfam://join?...` invite code.

### Quick Local Run

```sh
AGY_FAMILY_ADMIN_KEY=my-secret npm run serve
# Open http://127.0.0.1:8787
```

---

## 2. Member Onboarding (1 Line — Works in Both IDE & CLI)

### Option 1: Unified CLI + Native `/family` Slash Command (Recommended)

Install via npm (macOS / Linux / Windows, Node.js ≥ 22.13):

```sh
npm i -g agy-family
agy-family join "agyfam://join?d=..." --daemon
```

Or use the 1-line curl installer on macOS / Linux (no `git clone` needed):

```sh
curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/install.sh | bash -s -- "agyfam://join?d=..."
```

This installs the zero-dependency `agy-family` CLI, enables a background OS heartbeat, and registers a global **`/family` zero-token slash command** + **`Stop` auto-sync hook** inside both **Antigravity IDE** and **`agy` CLI**:
- `/family` or `/family 7d` / `/family cycle` — view family leaderboard & personal cap progress inline (**0 tokens**)
- `/family sync` — trigger immediate delta sync
- `/family audit` — inspect the exact last transmitted JSON payload
- Run `agy-family uninstall` anytime to cleanly remove hooks, skill, daemon, and credentials.

### Option 2: Optional `.vsix` Desktop IDE Extension (No Node.js required)
1. Download the latest `agy-family-*.vsix` from [GitHub Releases](https://github.com/xy-tuoren/agy-family/releases/latest) and drag it into Extensions.
2. Click the manager's IDE extension link or click **`Join agy-family`** in the status bar and paste your `agyfam://join?d=...` invite code. Shares the same local anonymous `deviceId` as the CLI so running both never double-counts.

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
