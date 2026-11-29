# Changelog

All notable changes to **agy-family** are documented in this file.

## [0.2.0] - 2026-11-29

### Fixed
- **Real-Time SQLite WAL Scanning (`packages/core/src/wal.mjs`, `scanner.mjs`)**: Added a zero-dependency pure-JS read-only SQLite WAL frame merger so the WASM `sql.js` IDE extension immediately captures active, uncheckpointed Antigravity Desktop & CLI conversations, and included `-wal` `mtimeMs`/`size` in the local scan cache so active conversations never stall on stale cache hits.
- **Manager Console Copy Invite Button (`packages/server-core/src/ui.mjs`)**: Replaced broken inline `onclick="...JSON.stringify..."` HTML attributes with clean event delegation and added an HTTP clipboard fallback for LAN deployments.
- **Unknown Model Pricing Blind Spot (`packages/core/src/pricing.mjs`)**: Added conservative mid-tier fallback estimation (`FALLBACK_UNKNOWN_RATE`) so newly launched or unmapped model enums (e.g. `Model #1532`) never silently report `$0.00` on the leaderboard, and marked estimated rates with an `est.` pill in the UI.
- **Accurate Cap Scope Alerts (`packages/server-core/src/index.mjs`, `stats.mjs`, `packages/extension/src/extension.mjs`)**: Added missing weekly (`7d`) and cycle-warn Webhook alerts, and separated daily / weekly / cycle toast dedupe keys and localized messages in the IDE extension.
- **HTTP Status Semantics (`packages/server-core/src/index.mjs`)**: Distinguished `400`/`413` client validation errors from unexpected `500` server errors.

### Added
- **Delta Sync + D1/SQLite Batching + Isolate Migration Cache (`packages/core/src/sync.mjs`, `packages/worker/src/index.mjs`, `packages/server-node/src/db-sqlite.mjs`)**: Clients now upload only changed hourly buckets during background heartbeats (with `--full` / IDE `Force Full Re-Sync`), Workers cache schema initialization per isolate instead of running 8 DDL queries on every request, and upserts execute in batched transactions with conditional `DO UPDATE` — cutting Cloudflare D1 writes by **98%+**.
- **Interactive Member Drill-Down & CSV Settlement Export (`GET /api/board/member/:id`, `GET /api/board/export.csv`)**: Click any member row on the leaderboard to inspect daily/weekly/cycle cap bars, 7-day trend, IDE vs CLI split, and model breakdown; export UTF-8 BOM CSV reports for fair-use monthly settlement in 1 click.
- **Complete Manager Console (`packages/server-core/src/ui.mjs`)**: Inline member editing (name, color, per-member caps), member pause/resume toggle, full settings editor (`boardViewKey`, timezone, `creditsPerUsd`, `webhookType`), credits snapshot history with typo delete (`DELETE /api/admin/credits/:id`), recent alert log viewer, and 1-click Console Lock.
- **View Key Auto-Carry & 30-Second Member Onboarding Modal (`packages/core/src/invite.mjs`, `ui.mjs`, `extension.mjs`, `cli`)**: Optional `boardViewKey` is now embedded directly inside newly created/rotated `agyfam://` invite codes so members open protected boards without a second password, plus a built-in "How to Join / 如何上车" modal on the dashboard.
- **Bilingual IDE Extension with Visible Offline State (`packages/extension/src/extension.mjs`)**: Auto-follows IDE language (`zh` / `en`), prefers native `node:sqlite` when available with automatic WAL-aware `sql.js` fallback, and visibly flags sync failures in the status bar (`$(cloud-offline)`) instead of failing silently.
- **Automated `.vsix` GitHub Release Workflow (`.github/workflows/release.yml`)**: Pushing a `v*` tag runs full tests, packages the cross-platform `.vsix`, and attaches it automatically to the GitHub Release.

## [0.1.0] - 2026-11-29

### Added
- Initial release of `agy-family`: zero-privacy read-only SQLite/protobuf usage scanner, Antigravity Desktop IDE `.vsix` extension (`sql.js`), lightweight CLI, Cloudflare Workers + D1 deployment (including 1-click Deploy to Cloudflare button), multi-arch GHCR Docker image + 1-line deploy script, transparent zh/en dark/light dashboard, multi-platform Webhooks, and shared AI Credits reconciliation.
