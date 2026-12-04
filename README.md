# agy-family

**Zero-privacy-leak transparent usage dashboard & fair-use quota guardrail for Google One / Antigravity family groups.**

<p>
  <a href="https://www.npmjs.com/package/agy-family"><img alt="npm version" src="https://img.shields.io/npm/v/agy-family?style=flat-square&color=E85D04"></a>
  <img alt="Node 22.13+" src="https://img.shields.io/badge/node-%E2%89%A522.13-0EA5E9?style=flat-square">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-10B981?style=flat-square">
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-6366F1?style=flat-square"></a>
  <a href="https://linux.do/"><img alt="LINUX DO" src="https://img.shields.io/badge/LINUX_DO-Community-1677FF?style=flat-square"></a>
</p>

**English** · [简体中文](./README.zh-CN.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

![agy-family Transparent Family Usage Board Preview](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/dashboard-preview.png)

<details>
<summary><strong>More Screenshots (Member Detail · Dark Mode · Integrity Audit &amp; Rules)</strong></summary>

| Member Detail Drawer (7d Trend &amp; Weekly Pool Breakdown) | Dark Mode &amp; 24h Rhythm |
| :---: | :---: |
| ![Member Detail](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/member-detail.png) | ![Dark Mode](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/dashboard-dark.png) |

| Integrity Audit &amp; Multi-Drop Attribution | Quotas, 3-Tier Pricing &amp; Min Version Gate |
| :---: | :---: |
| ![Integrity Audit](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/admin-audit.png) | ![Rules & Min Version Gate](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/admin-rules.png) |

</details>

---

## Quick Start (30 Seconds · Node.js ≥ 22.13)

One zero-dependency CLI handles **hosting**, **live shared quota sync**, **passwordless board access**, and **member onboarding** across both **Antigravity Desktop IDE** and **`agy` CLI** (Windows / macOS / Linux, no `git clone`).

### 1. Family Manager — Deploy Your Board (Choose Cloudflare Free Tier or Docker)

#### Option 1: Cloudflare Workers + D1 Free Tier (Recommended · Serverless)

```sh
npm i -g agy-family
agy-family deploy
```

On first run, the interactive `↑/↓` wizard automatically lists detected local Antigravity emails (or lets you type another family manager email / skip joining this machine), then completes **Cloudflare Workers + D1 provisioning → manager setup → live master quota binding → passwordless browser launch** in one flow.

#### Option 2: Docker / VPS Self-Hosting (Prebuilt `amd64/arm64` Image · Built-in SQLite)

- **One-line installer** (recommended — generates a strong random admin key with `umask 077`, binds `127.0.0.1:8787` by default, and launches `ghcr.io/xy-tuoren/agy-family:latest`):
  ```sh
  curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/docker-deploy.sh | bash
  ```
- **Docker Compose** (ideal with a custom domain & reverse proxy):
  ```sh
  git clone https://github.com/xy-tuoren/agy-family.git && cd agy-family
  cp .env.example .env
  # Set AGY_FAMILY_ADMIN_KEY (e.g. `openssl rand -hex 32`) in .env;
  # behind a reverse proxy also set PUBLIC_BASE_URL=https://family.example.com and TRUST_PROXY=1
  docker compose up -d
  ```
- **Direct `docker run`**:
  ```sh
  export AGY_FAMILY_ADMIN_KEY="$(openssl rand -hex 32)"
  docker run -d --name agy-family --restart unless-stopped \
    --cap-drop ALL --security-opt no-new-privileges \
    -p 127.0.0.1:8787:8787 \
    -e AGY_FAMILY_ADMIN_KEY \
    -e BOARD_TITLE="Antigravity Family Board" \
    -e PUBLIC_BASE_URL="https://family.example.com" \
    -e TRUST_PROXY=1 \
    -v agy_family_data:/data \
    ghcr.io/xy-tuoren/agy-family:latest
  ```

> **Reverse Proxy, Security & Upgrades**:
> - The container runs with minimal privileges (`cap_drop: ALL`, `no-new-privileges`) and binds `127.0.0.1:8787` by default. Put **Caddy / Nginx / Cloudflare Tunnel** in front and set `TRUST_PROXY=1` (or `TRUST_PROXY=cloudflare`) in `.env` so client IPs and rate limits see real addresses; set `BIND_HOST=0.0.0.0` only if intentionally exposing port `8787` directly.
> - Link your self-hosted board to the local CLI for inviting members and passwordless browser login: `agy-family host link --url https://family.example.com --admin-key <AGY_FAMILY_ADMIN_KEY>`.
> - Upgrade anytime with `docker compose pull && docker compose up -d` — all history persists in the `agy_family_data` volume (`/data/agy-family.db`).

#### Invite Family Members

```sh
agy-family invite "Alice" --email "alice@gmail.com" --quota 20
```

(Prints both an **AI-chat paste prompt** for non-technical members and a terminal one-liner.)

### 2. Family Member — Join Once, Sync Automatically

Paste the one-line command from your family manager (or paste the AI prompt directly into Antigravity IDE):

```sh
npm i -g agy-family
agy-family join "agyfam://join?d=..."
```

Then use zero-token `/family` slash commands directly inside **Antigravity IDE** or **`agy` CLI** (auto-registered via `~/.gemini/skills/family/SKILL.md` + `PreInvocation` hook; run `agy-family hook on` anytime to enable/refresh):
- `/family` · `/family 7d` · `/family cycle` · `/family 30d` — view family leaderboard & personal quota progress (**0 tokens**)
- `/family ls` · `/family open` (or terminal `agy-family open`) — list groups or passwordless browser dashboard login
- `/family sync` · `/family audit` · `/family join` · `/family leave` — sync, inspect exact last uploaded JSON, or switch groups
- `agy-family update` — upgrade CLI & refresh hooks in one command (`agy-family update --server` also upgrades your cloud board)
- `agy-family uninstall` — remove hooks, `/family` skill, and member credentials (pass `--purge-hosts` to also delete saved host admin keys)

### 3. AI Agent Skill (Let Your AI Deploy, Manage & Troubleshoot)

Install the bundled standard Agent Skill ([`skills/agy-family/SKILL.md`](./skills/agy-family/SKILL.md)) into Antigravity, Claude Code, Codex, or Cursor:

```sh
npx skills add xy-tuoren/agy-family
```

---

## Why `agy-family`?

1. **Covers Both Desktop IDE & `agy` CLI**: Scans local `conversations/*.db` plus live `.db-wal` frames and context-compacted turns strictly read-only, syncing automatically after each turn via the `Stop` hook.
2. **Auditable Zero-Privacy-Leak Guarantee**: Extracts **only numeric step metadata** (hour bucket, source, model, token counts, reference USD) and quota percentages. **Prompts, replies, file paths, code, session IDs, and Google credentials never leave your device.** Inspect the exact payload anytime via `agy-family audit`.
3. **Same-Denominator Shared Weekly Pool & Fair-Use Guardrails**: Reconciles Google One AI Pro / AI Ultra 5h and weekly shared pools across master & verified members, evaluates each member clearly (`估算 56.2% / 限额 20%`, `超出 2.8×`), supports SHA-256 non-family account exclusion (`非家庭组号 · 免计`), device-switch fingerprint tags (`#xxxx` + `新设备`), CSV export, and Webhook alerts (Feishu, DingTalk, WeCom, Telegram, Discord, custom HTTPS).
4. **Multi-Layer Anti-Tamper & Suspect Attribution**: Server-side monotonic high-water locks (`MAX()`), anonymous per-conversation session odometer (`session.wipe` catches deleting individual big chats even if total steps grow), 14-day multi-drop time-slice intersection correlation (`dropCorrelation`), collaborative quota outlier rejection (`quota.outlier`), payload anomaly / downgrade detection, and an optional admin **minimum client version gate** (`426 Upgrade Required`).
5. **Free-Tier-Friendly Dual Self-Hosting**: Delta-bucket sync + batched D1 writes cut Cloudflare D1 writes by **98%+**, running comfortably within Cloudflare Workers & D1 Free Tier (or Docker / Node.js SQLite).

---

## More Deployment & Advanced Options

<details>
<summary><strong>Option A: 1-Click Browser Deploy to Cloudflare (Zero CLI)</strong></summary>

Click the button below — Cloudflare forks the template, provisions a free D1 database, prompts for `AGY_FAMILY_ADMIN_KEY`, and deploys automatically:

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

Optionally link it to your local CLI afterwards:

```sh
agy-family host link --url https://your-board.workers.dev --admin-key adm_...
```

</details>

<details>
<summary><strong>Option B: Bare-Metal Node.js 22 (No Docker · Built-in SQLite)</strong></summary>

Run directly with built-in Node.js `node:sqlite` (zero external database required):

```sh
npm i -g agy-family
agy-family serve --port 8787
```

</details>

<details>
<summary><strong>Option C: Non-Interactive Deploy, Multi-Group Management & macOS/Linux Curl Installer</strong></summary>

- **Non-interactive Cloudflare deploy** (for scripts/CI):
  ```sh
  agy-family deploy --self --member "Owner" --email "master@gmail.com"
  ```
- **Multi-group management**:
  ```sh
  agy-family ls                          # List all hosted & joined family groups
  agy-family host show [--reveal-key]    # Show active hosted group (admin key redacted by default)
  agy-family host use <group-name|index> # Switch active hosted group
  agy-family open <group-name|index>     # Passwordless browser login
  agy-family open --link                 # Print 5-minute single-use mobile link
  agy-family master bind                 # Re-pick / bind master account with ↑/↓
  ```
- **macOS / Linux curl installer** (without npm; enforces HTTPS TLS 1.2+, supports `AGY_FAMILY_VERSION=v0.6.40` and `AGY_FAMILY_SHA256=<hex>`):
  ```sh
  curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/install.sh | bash -s -- "agyfam://join?d=..."
  ```

</details>

---

## Repository Layout & Development

```text
packages/
├── core/          # Zero-dep read-only SQLite + protobuf usage parser, pricing, buckets, Cloud Code quota
├── server-core/   # Shared Web-Standard Fetch API server + Dashboard UI + Admin Console + Webhooks
├── worker/        # Cloudflare Workers + D1 adapter
├── server-node/   # Zero-dep Node.js >=22.13 built-in node:sqlite server
└── cli/           # Unified zero-dep CLI (deploy, update, invite, join, sync, status, audit, open, serve)
skills/
└── agy-family/    # Standard Agent Skill (SKILL.md + REFERENCE.md)
```

```sh
npm test                 # Run unit, integration, and Cloudflare D1 adapter tests
HOST=127.0.0.1 npm run serve
```

## Feedback, Acknowledgments &amp; License

- Found a bug or have a suggestion? Please [open an issue](https://github.com/xy-tuoren/agy-family/issues). If `agy-family` helps your family group, a ⭐ star is appreciated!
- Thanks to the [LINUX DO](https://linux.do/) community for feedback, discussions, and support.
- **License**: [MIT](./LICENSE) — 100% open source with zero closed-source components.

## Star History

<a href="https://www.star-history.com/#xy-tuoren/agy-family&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date" />
 </picture>
</a>
