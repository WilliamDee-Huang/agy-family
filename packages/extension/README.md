# agy-family — Antigravity Family Usage Board Extension

Zero-privacy-leak fair-use usage sync and agreed budget guardrail for Google One / Antigravity family groups.

## Privacy Guarantee
- Reads **only** numeric SQLite step metadata (`~/.gemini/antigravity/conversations/*.db` and `~/.gemini/antigravity-cli/conversations/*.db`) via bundled WASM SQLite (`sql.js`).
- **Never** reads or uploads prompts, replies, code, file paths, or Google credentials.
- Run **agy-family: Inspect Last Sync Payload (Privacy Audit)** anytime inside your IDE to inspect every single byte transmitted.

## Quick Start
1. Install this extension in Antigravity IDE (or VS Code).
2. Click **Join agy-family** in the bottom-right status bar (or press `Cmd/Ctrl+Shift+P` -> `agy-family: Join Family Board`).
3. Paste the `agyfam://join?...` invite code from your family manager. Done!
