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
  # Scoped to LISTEN sockets only. A plain `lsof -ti tcp:$port` also matches any OTHER
  # process that merely has a socket referencing this port — e.g. if a browser tab is open
  # to localhost:$port, macOS's shared com.apple.WebKit.Networking.xpc process shows up too
  # (it holds the client side of that connection). Killing that XPC process breaks the
  # browser's networking well beyond this one tab. Restricting to -sTCP:LISTEN targets only
  # the actual dev server process bound to the port.
  pids=$(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null)
  if [ -n "$pids" ]; then
    echo "Killing process(es) on port $port: $pids"
    kill $pids 2>/dev/null
    sleep 1
    pids=$(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null)
    if [ -n "$pids" ]; then
      echo "Still alive, force-killing: $pids"
      kill -9 $pids 2>/dev/null
    fi
  else
    echo "Port $port already free"
  fi
}

kill_pidfile() {
  local pidfile="$1"
  local label="$2"
  if [ -f "$pidfile" ]; then
    local pid
    pid=$(cat "$pidfile" 2>/dev/null)
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      echo "Stopping $label (PID $pid from $pidfile)"
      kill "$pid" 2>/dev/null
      sleep 1
      kill -9 "$pid" 2>/dev/null
    fi
    rm -f "$pidfile"
  fi
}

echo "==> Stopping backend (:8000) and frontend (:3000)..."
kill_pidfile "$LOG_DIR/backend.pid" "backend"
kill_pidfile "$LOG_DIR/frontend.pid" "frontend"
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
cd "$BACKEND_DIR" || exit 1
set -a
# shellcheck disable=SC1091
source .env
set +a
nohup go run main.go >> "$LOG_DIR/backend.log" 2>&1 &
BACKEND_PID=$!
echo "$BACKEND_PID" > "$LOG_DIR/backend.pid"
echo "Backend PID: $BACKEND_PID"

echo "==> Starting frontend..."
cd "$FRONTEND_DIR" || exit 1
nohup npm run dev >> "$LOG_DIR/frontend.log" 2>&1 &
FRONTEND_PID=$!
echo "$FRONTEND_PID" > "$LOG_DIR/frontend.pid"
echo "Frontend PID: $FRONTEND_PID"

wait_for_port() {
  local port="$1"
  local name="$2"
  local i
  for i in $(seq 1 30); do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN -t >/dev/null 2>&1; then
      echo "==> $name is listening on :$port"
      return 0
    fi
    sleep 1
  done
  echo "ERROR: $name did not start on :$port within 30s — check logs in $LOG_DIR/"
  return 1
}

FAILED=0
wait_for_port 8000 backend || FAILED=1
wait_for_port 3000 frontend || FAILED=1

if [ "$FAILED" -ne 0 ]; then
  echo ""
  echo "One or more services failed to start. Recent log output:"
  tail -15 "$LOG_DIR/backend.log" 2>/dev/null || true
  tail -15 "$LOG_DIR/frontend.log" 2>/dev/null || true
  exit 1
fi

echo ""
echo "Backend:  http://localhost:8000  (log: $LOG_DIR/backend.log)"
echo "Frontend: http://localhost:3000  (log: $LOG_DIR/frontend.log)"
echo ""
echo "Tail logs with: tail -f $LOG_DIR/backend.log $LOG_DIR/frontend.log"
