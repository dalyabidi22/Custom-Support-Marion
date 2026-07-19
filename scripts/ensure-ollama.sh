#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PID_FILE="$ROOT/.ollama-dev.pid"
LOG_FILE="$ROOT/.ollama-dev.log"
ENV_FILE="$ROOT/apps/api/.env"

read_env() {
  if [ ! -f "$ENV_FILE" ]; then
    return
  fi
  # shellcheck disable=SC1090
  set -a
  source "$ENV_FILE"
  set +a
}

needs_ollama() {
  if [ "${EMBEDDING_PROVIDER:-}" = "ollama" ]; then
    return 0
  fi
  if [ -f "$ENV_FILE" ] && grep -qE '^EMBEDDING_PROVIDER=ollama' "$ENV_FILE"; then
    return 0
  fi
  return 1
}

ollama_ready() {
  curl -sf "${OLLAMA_BASE_URL:-http://127.0.0.1:11434}/api/tags" >/dev/null 2>&1
}

model_available() {
  local model="${OLLAMA_EMBED_MODEL:-nomic-embed-text}"
  ollama list 2>/dev/null | grep -q "$model"
}

if ! needs_ollama; then
  exit 0
fi

read_env

if ! command -v ollama >/dev/null 2>&1; then
  echo ""
  echo "EMBEDDING_PROVIDER=ollama but the ollama CLI is not installed."
  echo ""
  echo "  brew install ollama"
  echo "  ollama pull nomic-embed-text"
  echo ""
  exit 1
fi

if ollama_ready; then
  echo "Ollama is already running."
else
  echo "Starting ollama serve..."
  nohup ollama serve >>"$LOG_FILE" 2>&1 &
  echo $! >"$PID_FILE"

  for _ in $(seq 1 30); do
    if ollama_ready; then
      echo "Ollama is ready."
      break
    fi
    sleep 1
  done

  if ! ollama_ready; then
    echo ""
    echo "Ollama did not become ready within 30 seconds."
    echo "Check $LOG_FILE or run: ollama serve"
    echo ""
    exit 1
  fi
fi

if ! model_available; then
  echo "Pulling ${OLLAMA_EMBED_MODEL:-nomic-embed-text} (first time only)..."
  ollama pull "${OLLAMA_EMBED_MODEL:-nomic-embed-text}"
fi
