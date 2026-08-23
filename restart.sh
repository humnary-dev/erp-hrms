#!/bin/bash
# Kills whatever is on backend (:8000) / frontend (:3000) and restarts both fresh.
# Usage: ./restart.sh   (or: bash restart.sh)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"
LOG_DIR="$SCRIPT_DIR/logs"
mkdir -p "$LOG_DIR"

kill_port() {
  local port="$1"
  local pids
  pids=$(lsof -nP -ti tcp:"$port" 2>/dev/null)
  if [ -n "$pids" ]; then
    echo "Killing process(es) on port $port: $pids"
    kill $pids 2>/dev/null
    sleep 1
    pids=$(lsof -nP -ti tcp:"$port" 2>/dev/null)
    if [ -n "$pids" ]; then
      echo "Still alive, force-killing: $pids"
      kill -9 $pids 2>/dev/null
    fi
  else
    echo "Port $port already free"
  fi
}

echo "==> Stopping backend (:8000) and frontend (:3000)..."
kill_port 8000
kill_port 3000

# Backend needs postgres/localstack/nats/redis up (backend/docker-compose.yml) — just a heads-up,
# this script doesn't manage those.
if ! docker ps --format '{{.Names}}' 2>/dev/null | grep -q "backend-postgres-1"; then
  echo ""
  echo "WARNING: docker deps (postgres/localstack/nats/redis) don't look like they're running."
  echo "         Run: (cd \"$BACKEND_DIR\" && docker compose up -d postgres localstack nats redis)"
  echo ""
fi

echo "==> Starting backend..."
(
  cd "$BACKEND_DIR" || exit 1
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
  nohup go run main.go > "$LOG_DIR/backend.log" 2>&1 &
  echo "Backend PID: $!"
)

echo "==> Starting frontend..."
(
  cd "$FRONTEND_DIR" || exit 1
  nohup npm run dev > "$LOG_DIR/frontend.log" 2>&1 &
  echo "Frontend PID: $!"
)

echo ""
echo "Backend:  http://localhost:8000  (log: $LOG_DIR/backend.log)"
echo "Frontend: http://localhost:3000  (log: $LOG_DIR/frontend.log)"
echo ""
echo "Tail logs with: tail -f $LOG_DIR/backend.log $LOG_DIR/frontend.log"
