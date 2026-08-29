#!/bin/bash
# Kills whatever is on backend (:8000) / frontend (:3000) and restarts both fresh.
# Usage: ./restart.sh   (or: bash restart.sh)

# Cursor/agent/GUI shells often omit /usr/sbin — without it `lsof` is missing, kill_port
# silently does nothing, the old listener survives, and /healthz still passes on stale code.
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:${PATH:-}"
LSOF="$(command -v lsof 2>/dev/null || echo /usr/sbin/lsof)"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"
LOG_DIR="$SCRIPT_DIR/logs"
mkdir -p "$LOG_DIR"

port_listener_pids() {
  "$LSOF" -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null
}

kill_port() {
  local port="$1"
  local pids
  # Scoped to LISTEN sockets only. A plain `lsof -ti tcp:$port` also matches any OTHER
  # process that merely has a socket referencing this port — e.g. if a browser tab is open
  # to localhost:$port, macOS's shared com.apple.WebKit.Networking.xpc process shows up too
  # (it holds the client side of that connection). Killing that XPC process breaks the
  # browser's networking well beyond this one tab. Restricting to -sTCP:LISTEN targets only
  # the actual dev server process bound to the port.
  pids=$(port_listener_pids "$port")
  if [ -n "$pids" ]; then
    echo "Killing process(es) on port $port: $pids"
    kill $pids 2>/dev/null
    sleep 1
    pids=$(port_listener_pids "$port")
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

# `go run` / `npm run dev` wrappers exit when killed but can leave a child listener behind.
kill_stale_dev_processes() {
  pkill -f "go run main.go" 2>/dev/null || true
  pkill -f "npm run dev" 2>/dev/null || true
  pkill -f "next dev" 2>/dev/null || true
}

wait_for_port_free() {
  local port="$1"
  local name="$2"
  local i
  for i in $(seq 1 10); do
    if [ -z "$(port_listener_pids "$port")" ]; then
      return 0
    fi
    sleep 0.5
  done
  echo "ERROR: $name still listening on :$port after stop"
  echo "       Inspect with: $LSOF -nP -iTCP:$port -sTCP:LISTEN"
  return 1
}

echo "==> Stopping backend (:8000) and frontend (:3000)..."
kill_pidfile "$LOG_DIR/backend.pid" "backend"
kill_pidfile "$LOG_DIR/frontend.pid" "frontend"
kill_stale_dev_processes
kill_port 8000
kill_port 3000
sleep 1
kill_stale_dev_processes
kill_port 8000
kill_port 3000

STOP_FAILED=0
wait_for_port_free 8000 backend || STOP_FAILED=1
wait_for_port_free 3000 frontend || STOP_FAILED=1
if [ "$STOP_FAILED" -ne 0 ]; then
  exit 1
fi

# Backend needs postgres/minio/nats/redis up (backend/docker-compose.yml) — just a heads-up,
# this script doesn't manage those. LocalStack is optional (only for `kms-bootstrap --via-kms`).
if ! docker ps --format '{{.Names}}' 2>/dev/null | grep -q "backend-postgres-1"; then
  echo ""
  echo "WARNING: docker deps (postgres/minio/nats/redis) don't look like they're running."
  echo "         Run: (cd \"$BACKEND_DIR\" && docker compose up -d postgres minio minio-init nats redis)"
  echo ""
fi

echo "==> Starting backend..."
cd "$BACKEND_DIR" || exit 1
set -a
# shellcheck disable=SC1091
source .env
set +a
nohup go run main.go >> "$LOG_DIR/backend.log" 2>&1 &
echo "Backend launcher PID: $!"

echo "==> Starting frontend..."
cd "$FRONTEND_DIR" || exit 1
nohup npm run dev >> "$LOG_DIR/frontend.log" 2>&1 &
echo "Frontend launcher PID: $!"

wait_for_port() {
  local port="$1"
  local name="$2"
  local i
  for i in $(seq 1 30); do
    if [ -n "$(port_listener_pids "$port")" ]; then
      echo "==> $name is listening on :$port"
      return 0
    fi
    sleep 1
  done
  echo "ERROR: $name did not start on :$port within 30s — check logs in $LOG_DIR/"
  return 1
}

record_listener_pid() {
  local port="$1"
  local pidfile="$2"
  local pid
  pid=$(port_listener_pids "$port" | head -1)
  if [ -n "$pid" ]; then
    echo "$pid" > "$pidfile"
    echo "Recorded $pidfile listener PID: $pid"
  fi
}

# The port being open only means the listener is bound — gogf can accept connections before its
# DB pool/migrations check has finished, and the frontend starts almost simultaneously (both are
# nohup'd back to back above) and does server-side fetch() calls to the backend on its very first
# page render. Hitting that render before the backend has actually finished booting produces a
# real "[TypeError: fetch failed]" on the first page load that clears up on refresh — confirmed
# reproducing exactly that symptom. Polling /healthz for an actual 200 (not just a listening
# socket) closes that race.
wait_for_backend_health() {
  local i body
  for i in $(seq 1 30); do
    body="$(curl -sf "http://localhost:8000/healthz" 2>/dev/null)"
    if [ -n "$body" ]; then
      echo "==> backend passed health check (/healthz): $body"
      return 0
    fi
    sleep 1
  done
  echo "ERROR: backend did not pass /healthz within 30s — check logs in $LOG_DIR/"
  return 1
}

# Confirms the recorded listener PID is still alive a few seconds after we declared success — a
# process that dies right after this script exits (e.g. a background job reaped by the invoking
# terminal/tool once its command "completes") would otherwise look identical to a healthy restart:
# /healthz above still passed, but the app would then be served by whatever OLD process (if any)
# is still bound to the port, and any change just made would silently not be live.
verify_still_alive_after() {
  local port="$1"
  local name="$2"
  local delay="$3"
  sleep "$delay"
  if [ -z "$(port_listener_pids "$port")" ]; then
    echo "WARNING: $name was listening right after start but is no longer running ${delay}s later."
    echo "         If you're running this from an editor/agent terminal, that terminal may be"
    echo "         killing background jobs when the command 'finishes' — try a plain terminal."
    return 1
  fi
  return 0
}

FAILED=0
wait_for_port 8000 backend || FAILED=1
if [ "$FAILED" -eq 0 ]; then
  record_listener_pid 8000 "$LOG_DIR/backend.pid"
  wait_for_backend_health || FAILED=1
fi
wait_for_port 3000 frontend || FAILED=1
if [ "$FAILED" -eq 0 ]; then
  record_listener_pid 3000 "$LOG_DIR/frontend.pid"
fi

if [ "$FAILED" -ne 0 ]; then
  echo ""
  echo "One or more services failed to start. Recent log output:"
  tail -15 "$LOG_DIR/backend.log" 2>/dev/null || true
  tail -15 "$LOG_DIR/frontend.log" 2>/dev/null || true
  exit 1
fi

echo "==> Confirming both are still alive 5s later (catches a terminal reaping the background jobs)..."
ALIVE_FAILED=0
verify_still_alive_after 8000 backend 5 || ALIVE_FAILED=1
verify_still_alive_after 3000 frontend 0 || ALIVE_FAILED=1
if [ "$ALIVE_FAILED" -ne 0 ]; then
  echo ""
  echo "Restart is NOT reliable in this terminal — see warning(s) above."
  exit 1
fi

echo ""
echo "Backend:  http://localhost:8000  (log: $LOG_DIR/backend.log)"
echo "Frontend: http://localhost:3000  (log: $LOG_DIR/frontend.log)"
echo ""
echo "Tail logs with: tail -f $LOG_DIR/backend.log $LOG_DIR/frontend.log"
