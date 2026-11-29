#!/usr/bin/env bash
# One-command Docker deployment for agy-family (no git clone required).
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/xy-tuoren/agy-family/main/scripts/docker-deploy.sh | bash
# Optional env vars:
#   AGY_FAMILY_DIR=~/agy-family PORT=8787 BOARD_TITLE="My Family Board" PUBLIC_BASE_URL=https://...

set -euo pipefail

INSTALL_DIR="${AGY_FAMILY_DIR:-$HOME/agy-family}"
PORT="${PORT:-8787}"
BOARD_TITLE="${BOARD_TITLE:-Antigravity Family Board}"
PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-}"
IMAGE="${AGY_FAMILY_IMAGE:-ghcr.io/xy-tuoren/agy-family:latest}"

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: docker is not installed. Install Docker first: https://docs.docker.com/get-docker/" >&2
  exit 1
fi

if docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD=(docker compose)
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_CMD=(docker-compose)
else
  echo "Error: docker compose plugin is not installed." >&2
  exit 1
fi

mkdir -p "$INSTALL_DIR"
cd "$INSTALL_DIR"

if [ -f .env ]; then
  echo "Found existing $INSTALL_DIR/.env — preserving your AGY_FAMILY_ADMIN_KEY and settings."
  ADMIN_KEY="$(grep -E '^AGY_FAMILY_ADMIN_KEY=' .env | head -n1 | cut -d= -f2- || true)"
else
  if command -v openssl >/dev/null 2>&1; then
    ADMIN_KEY="adm_$(openssl rand -hex 16)"
  else
    ADMIN_KEY="adm_$(LC_ALL=C tr -dc 'a-f0-9' </dev/urandom | head -c 32)"
  fi

  cat > .env <<EOF
AGY_FAMILY_ADMIN_KEY=${ADMIN_KEY}
BOARD_TITLE=${BOARD_TITLE}
PUBLIC_BASE_URL=${PUBLIC_BASE_URL}
BOARD_VIEW_KEY=
DEFAULT_DAILY_CAP_USD=10
DEFAULT_WEEKLY_CAP_USD=50
DEFAULT_CYCLE_CAP_USD=150
PORT=${PORT}
EOF
  chmod 600 .env
fi

cat > docker-compose.yml <<EOF
services:
  agy-family:
    image: ${IMAGE}
    container_name: agy-family
    restart: unless-stopped
    ports:
      - "\${PORT:-8787}:8787"
    env_file:
      - .env
    environment:
      DB_PATH: /data/agy-family.db
    volumes:
      - agy_family_data:/data

volumes:
  agy_family_data:
EOF

echo "Pulling ${IMAGE} and starting agy-family..."
"${COMPOSE_CMD[@]}" pull
"${COMPOSE_CMD[@]}" up -d

echo -n "Waiting for health check on http://127.0.0.1:${PORT}/health "
for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1; then
    echo "OK!"
    break
  fi
  echo -n "."
  sleep 1
done

echo ""
echo "============================================================"
echo "  agy-family is live!"
echo "  Board URL:  ${PUBLIC_BASE_URL:-http://127.0.0.1:${PORT}}"
echo "  Admin Key:  ${ADMIN_KEY}"
echo "  Config dir: ${INSTALL_DIR}"
echo "============================================================"
echo "Open the Board URL, click '家庭组管理 / Manage family', unlock with your Admin Key,"
echo "and generate agyfam://join?... invite codes for your family members."
