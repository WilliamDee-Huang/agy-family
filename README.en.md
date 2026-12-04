# agy-family

**Transparent usage dashboard for Antigravity / Google family groups: see who used how much and whether anyone went over quota — numeric stats only, zero privacy leaks.**

<p>
  <a href="https://www.npmjs.com/package/agy-family"><img alt="npm version" src="https://img.shields.io/npm/v/agy-family?style=flat-square&color=E85D04"></a>
  <img alt="Node 22.13+" src="https://img.shields.io/badge/node-%E2%89%A522.13-0EA5E9?style=flat-square">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-10B981?style=flat-square">
  <a href="./LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-6366F1?style=flat-square"></a>
  <a href="https://linux.do/"><img alt="LINUX DO" src="https://img.shields.io/badge/LINUX_DO-Community-1677FF?style=flat-square"></a>
</p>

[简体中文](./README.md) · **English**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

![agy-family Transparent Family Usage Board Preview](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/dashboard-preview.png)

<details>
<summary><strong>More Screenshots (Member Detail · Dark Mode · Integrity Audit · Rules &amp; Version Gate)</strong></summary>

| Member Detail Drawer (Quota &amp; 7d Trend) | Dark Mode &amp; 24h Rhythm |
| :---: | :---: |
| ![Member Detail](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/member-detail.png) | ![Dark Mode](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/dashboard-dark.png) |

| Integrity Audit &amp; Drop Correlation | Quotas, 3-Tier Pricing &amp; Min Version Gate |
| :---: | :---: |
| ![Integrity Audit](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/admin-audit.png) | ![Rules & Min Version Gate](https://raw.githubusercontent.com/xy-tuoren/agy-family/main/assets/admin-rules.png) |

</details>

---

## Key Features

- **Clear Per-Member Usage**: Covers both Antigravity Desktop IDE and `agy` CLI, mapping each member's share, fair-use cap, and 7-day trend against the shared weekly pool.
- **Zero Privacy Leaks**: Reads only numeric stats locally (hour buckets, models, token counts, reference USD). **Prompts, replies, code, file paths, and Google credentials never leave your device.** Inspect the exact payload anytime via `agy-family audit`.
- **Auto-Skip Non-Family Accounts &amp; Anti-Tamper**: Automatically pauses reporting when switched to a non-family Gmail; includes delete-tamper detection, multi-drop anomaly attribution, minimum client version gate, and Webhook alerts (Feishu / DingTalk / WeCom / Telegram / Discord).
- **Zero-Cost Self-Hosting**: Zero-dependency CLI &amp; server supporting **Cloudflare Workers + D1 Free Tier** as well as **Docker / Node.js SQLite**.

---

## Quick Start (Node.js ≥ 22.13)

### 1. Family Manager: Deploy Your Board (Pick One)

#### Option 1: Cloudflare Free Tier (Recommended · Serverless)

```sh
npm i -g agy-family
agy-family deploy
```

Follow the interactive wizard to pick your local family manager email — it handles **Cloudflare D1 + Worker deployment → master quota binding → passwordless browser login** automatically.

#### Option 2: Docker / VPS Self-Hosting (Built-in SQLite)

- **One-line installer** (generates a strong admin key, binds `127.0.0.1:8787` by default):
  ```sh
  curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/docker-deploy.sh | bash
  ```
- **Docker Compose** (ideal with a custom domain &amp; reverse proxy):
  ```sh
  git clone https://github.com/xy-tuoren/agy-family.git && cd agy-family
  cp .env.example .env
  # Set a random AGY_FAMILY_ADMIN_KEY in .env (e.g. `openssl rand -hex 32`)
  # Behind Caddy / Nginx / Cloudflare Tunnel, also set PUBLIC_BASE_URL and TRUST_PROXY=1
  docker compose up -d
  ```
- **Link to local CLI** (for inviting members and passwordless login; upgrade with `docker compose pull && docker compose up -d`):
  ```sh
  agy-family host link --url https://family.example.com --admin-key <AGY_FAMILY_ADMIN_KEY>
  ```

### 2. Family Manager: Invite Members

```sh
agy-family invite "Alice" --email "alice@gmail.com" --quota 20
```

Outputs both an **AI-chat prompt** members can paste directly into Antigravity and a terminal one-liner.

### 3. Family Member: Join Once, Sync Automatically

```sh
npm i -g agy-family
agy-family join "agyfam://join?d=..."
```

Usage syncs automatically after each turn, and you can use zero-token `/family` slash commands inside Antigravity IDE / `agy` CLI:

- `/family` (`7d` / `cycle` / `30d`) — view family leaderboard &amp; personal quota progress
- `/family open` — passwordless browser dashboard login
- `/family audit` — inspect exact last uploaded JSON payload
- `/family sync` · `agy-family update` · `agy-family uninstall` — manual sync / upgrade / uninstall

### 4. Let AI Deploy &amp; Manage for You (Agent Skill)

Install into Antigravity / Claude Code / Codex / Cursor ([`skills/agy-family/SKILL.md`](./skills/agy-family/SKILL.md)):

```sh
npx skills add xy-tuoren/agy-family
```

Then simply ask your AI to deploy `agy-family` or invite a new member.

---

## More Options &amp; Details

<details>
<summary><strong>More Deployment Methods (Cloudflare Button · <code>docker run</code> · Bare-Metal Node.js · Curl Script)</strong></summary>

- **1-Click Cloudflare Browser Deploy** (zero CLI): click below, set `AGY_FAMILY_ADMIN_KEY`, and optionally link via `agy-family host link`.

  [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xy-tuoren/agy-family)

- **Direct `docker run`** (set `TRUST_PROXY=1` or `cloudflare` behind a reverse proxy; set `BIND_HOST=0.0.0.0` only when exposing port `8787` directly):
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
- **Bare-metal Node.js 22** (no Docker, built-in `node:sqlite`):
  ```sh
  npm i -g agy-family
  agy-family serve --port 8787
  ```
- **macOS / Linux curl installer** (no npm; supports `AGY_FAMILY_VERSION` and `AGY_FAMILY_SHA256`):
  ```sh
  curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/install.sh | bash -s -- "agyfam://join?d=..."
  ```

</details>

<details>
<summary><strong>Multi-Group &amp; Advanced CLI Commands</strong></summary>

```sh
agy-family deploy --self --member "Owner" --email "master@gmail.com" # Non-interactive deploy
agy-family ls                           # List all hosted & joined family groups
agy-family host show [--reveal-key]     # Show active hosted group info
agy-family host use <group-name|index>  # Switch active hosted group
agy-family open <group-name|index>      # Passwordless browser login
agy-family open --link                  # Print 5-minute single-use mobile link
agy-family master bind                  # Re-pick master quota account
agy-family update --server              # Upgrade both local CLI & cloud board
```

</details>

<details>
<summary><strong>How Privacy &amp; Anti-Tamper Work</strong></summary>

- **Zero-Privacy Upload**: Reads local `conversations/*.db` (including live `.db-wal` frames and compacted turns) strictly read-only, extracting only hour buckets, models, tokens, and reference USD. Google credentials stay on-device solely to query official quota endpoints.
- **Auto-Skip Non-Family Accounts**: Compares member emails via SHA-256 hash only; skips reporting automatically when switched to another account.
- **Multi-Layer Anti-Tamper**: Server-side `MAX()` monotonic high-water locks prevent undercounting; anonymous per-conversation session odometer (`session.wipe`), 14-day multi-drop time-slice correlation, collaborative quota outlier rejection (`quota.outlier`), anonymized device fingerprint `#xxxx`, and admin-configurable minimum client version gate (`426 Upgrade Required`).
- **Free-Tier Friendly**: Delta-bucket sync + batched D1 writes cut D1 writes by 98%+, keeping a full 6-member group well inside Cloudflare's free tier.

</details>

<details>
<summary><strong>Repository Layout &amp; Local Development</strong></summary>

```text
packages/
├── core/          # Zero-dep read-only SQLite + protobuf parser, pricing, buckets, quota
├── server-core/   # Shared server (API + light/dark UI + Admin Console + Webhooks)
├── worker/        # Cloudflare Workers + D1 adapter
├── server-node/   # Node.js >=22.13 built-in SQLite server
└── cli/           # Unified zero-dep CLI
skills/
└── agy-family/    # Standard Agent Skill (SKILL.md + REFERENCE.md)
```

```sh
npm test                 # Run unit, integration, and Cloudflare D1 adapter tests
HOST=127.0.0.1 npm run serve
```

</details>

---

## Feedback, Acknowledgments &amp; License

- Found a bug or have an idea? Please [open an issue](https://github.com/xy-tuoren/agy-family/issues). If `agy-family` helps your family group, a ⭐ star is appreciated!
- Thanks to the [LINUX DO](https://linux.do/) community for feedback, discussions, and support.
- Released under the [MIT](./LICENSE) license — 100% open source.

## Star History

<a href="https://www.star-history.com/#xy-tuoren/agy-family&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=xy-tuoren/agy-family&type=Date" />
 </picture>
</a>
