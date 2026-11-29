# agy-family — Antigravity Family Usage Board Extension

Zero-privacy-leak fair-use usage sync and agreed budget guardrail for Google One / Antigravity family groups (bilingual 简体中文 / English).

## Highlights
- **Real-Time SQLite WAL Support**: Reads active Antigravity Desktop IDE & CLI conversations immediately — even before SQLite WAL checkpoints.
- **Ultra-Light Delta Sync**: Uploads only changed hourly buckets during background heartbeats (with 1-click **Force Full Re-Sync** when needed).
- **Visible Sync Health & Accurate Cap Alerts**: Shows live personal + family totals in the bottom-right status bar, flags offline/error states clearly, and sends accurate separate reminders for daily, weekly, and cycle caps.
- **Zero Privacy Leak**: Reads **only** numeric SQLite step metadata (`~/.gemini/antigravity/conversations/*.db` and `~/.gemini/antigravity-cli/conversations/*.db`). **Never** reads or uploads prompts, replies, code, file paths, or Google credentials. Run **Inspect Last Sync Payload (Privacy Audit)** anytime to verify every byte transmitted.

## Quick Start
1. Install this extension in Antigravity IDE (or VS Code).
2. Click **Join agy-family** in the bottom-right status bar (or press `Cmd/Ctrl+Shift+P` -> `agy-family: Join Family Board`).
3. Paste the `agyfam://join?...` invite code from your family manager. Done!
