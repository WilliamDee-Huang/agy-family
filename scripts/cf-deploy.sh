#!/usr/bin/env bash
# One-command CLI deployment to Cloudflare Workers + D1.
# Automatically creates the D1 database if missing, applies migrations,
# prompts/generates AGY_FAMILY_ADMIN_KEY, and deploys.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DB_NAME="${AGY_FAMILY_D1_NAME:-agy-family-db}"

echo "1/4 Checking Cloudflare Wrangler login..."
npx --yes wrangler whoami >/dev/null 2>&1 || npx --yes wrangler login

echo "2/4 Provisioning D1 database (${DB_NAME}) if needed..."
EXISTING_ID="$(npx --yes wrangler d1 list --json 2>/dev/null | node -e '
  let s = "";
  process.stdin.on("data", c => s += c);
  process.stdin.on("end", () => {
    try {
      const list = JSON.parse(s);
      const hit = list.find(d => d.name === process.argv[1]);
      if (hit?.uuid) process.stdout.write(hit.uuid);
    } catch {}
  });
' "$DB_NAME")"

if [ -z "$EXISTING_ID" ]; then
  CREATE_OUT="$(npx --yes wrangler d1 create "$DB_NAME")"
  echo "$CREATE_OUT"
  EXISTING_ID="$(echo "$CREATE_OUT" | grep -Eo '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -n1)"
fi

if [ -z "$EXISTING_ID" ]; then
  echo "Error: Could not resolve D1 database_id for ${DB_NAME}." >&2
  exit 1
fi

echo "Using D1 database_id: ${EXISTING_ID}"
node -e '
  const fs = require("node:fs");
  const p = "wrangler.jsonc";
  const next = fs.readFileSync(p, "utf8").replace(/"database_id"\s*:\s*"[^"]*"/, `"database_id": "${process.argv[1]}"`);
  fs.writeFileSync(p, next, "utf8");
' "$EXISTING_ID"

echo "3/4 Applying D1 migrations..."
npx --yes wrangler d1 migrations apply DB --remote

echo "4/4 Configuring AGY_FAMILY_ADMIN_KEY & deploying Worker..."
if [ -n "${AGY_FAMILY_ADMIN_KEY:-}" ]; then
  printf '%s' "$AGY_FAMILY_ADMIN_KEY" | npx --yes wrangler secret put AGY_FAMILY_ADMIN_KEY
else
  GEN_KEY="adm_$(openssl rand -hex 16 2>/dev/null || node -e 'console.log(require("crypto").randomBytes(16).toString("hex"))')"
  echo "Generated Admin Key: ${GEN_KEY} (save this safely to unlock the Manager Console!)"
  printf '%s' "$GEN_KEY" | npx --yes wrangler secret put AGY_FAMILY_ADMIN_KEY
fi

npx --yes wrangler deploy
echo "✓ agy-family deployed to Cloudflare Workers + D1!"
