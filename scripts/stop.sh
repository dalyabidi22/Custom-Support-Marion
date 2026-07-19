#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "Stopping Custom-Support-Marion services..."
echo ""

stop_pid_file() {
  local pid_file="$1"
  local label="$2"

  if [ ! -f "$pid_file" ]; then
    return
  fi

  local pid
  pid="$(cat "$pid_file")"
  if kill -0 "$pid" 2>/dev/null; then
    echo "  - $label (pid $pid)"
    kill "$pid" 2>/dev/null || true
  fi
  rm -f "$pid_file"
}

stop_if_running() {
  local label="$1"
  local pattern="$2"
  local pids

  pids="$(pgrep -f "$pattern" 2>/dev/null || true)"
  if [ -n "$pids" ]; then
    echo "  - $label"
    pkill -f "$pattern" 2>/dev/null || true
  fi
}

stop_port() {
  local port="$1"
  local label="$2"
  local pids

  pids="$(lsof -ti:"$port" 2>/dev/null || true)"
  if [ -n "$pids" ]; then
    echo "  - $label (port $port)"
    # shellcheck disable=SC2086
    kill $pids 2>/dev/null || true
  fi
}

stop_pid_file "$ROOT/.ollama-dev.pid" "Ollama (started by dev)"

stop_if_running "API dev server" "mvp_Marion/apps/api/src/server.ts"
stop_if_running "Expo (chatmarion)" "mvp_Marion/apps/chatmarion"

stop_port 3000 "API"
stop_port 8081 "Metro bundler"

if docker info >/dev/null 2>&1; then
  if docker compose ps -q 2>/dev/null | grep -q .; then
    echo "  - Docker Postgres (docker compose down)"
    docker compose down
  fi
else
  echo "  (Docker not running — skipped Postgres)"
fi

echo ""
echo "Done."
