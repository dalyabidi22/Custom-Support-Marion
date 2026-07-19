#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if ! docker info >/dev/null 2>&1; then
  echo ""
  echo "Docker is not running."
  echo ""
  echo "  1. Open Docker Desktop and wait until it says \"Running\""
  echo "  2. Then run: pnpm db:setup && pnpm dev"
  echo ""
  exit 1
fi

docker compose up -d

echo "Waiting for Postgres..."
for _ in $(seq 1 30); do
  if docker compose exec -T db pg_isready -U app -d custom_support_marion >/dev/null 2>&1; then
    echo "Postgres is ready."
    exit 0
  fi
  sleep 1
done

echo "Postgres did not become ready within 30 seconds."
exit 1
