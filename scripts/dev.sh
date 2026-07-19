#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

pnpm db:up
bash scripts/ensure-ollama.sh

pnpm --filter api dev &
API_PID=$!

cleanup() {
  kill "$API_PID" 2>/dev/null || true
  if [ -f "$ROOT/.ollama-dev.pid" ]; then
    kill "$(cat "$ROOT/.ollama-dev.pid")" 2>/dev/null || true
    rm -f "$ROOT/.ollama-dev.pid"
  fi
}

trap cleanup EXIT INT TERM

# Expo must run in the foreground so i/a/w keyboard shortcuts work.
pnpm --filter chatmarion dev
