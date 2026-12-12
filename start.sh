#!/usr/bin/env bash
# Maison Ade / SEIZE / Forge Athletic — launch the shared backend.
# Usage:  ./start.sh          (defaults: port 3000, token demo2026)
#         PORT=8080 ADMIN_TOKEN=secret ./start.sh

set -euo pipefail
cd "$(dirname "$0")"

printf '\n  ==========================================\n'
printf '   Maison Ade / SEIZE / Forge Athletic\n'
printf '   Three sites, one backend\n'
printf '  ==========================================\n\n'

if ! command -v node >/dev/null 2>&1; then
  printf '  Node.js was not found on this machine.\n'
  printf '  Install the LTS build from https://nodejs.org and run this again.\n\n'
  exit 1
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 18 ]; then
  printf '  Node %s found, but 18 or newer is required.\n\n' "$(node -v)"
  exit 1
fi

export PORT="${PORT:-3000}"
export ADMIN_TOKEN="${ADMIN_TOKEN:-demo2026}"

printf '  Node    : %s\n' "$(node -v)"
printf '  Port    : %s\n' "$PORT"
printf '  Token   : %s\n\n' "$ADMIN_TOKEN"
printf '  Hub          http://localhost:%s/\n' "$PORT"
printf '  Hotel        http://localhost:%s/hotel/\n' "$PORT"
printf '  Restaurant   http://localhost:%s/restaurant/\n' "$PORT"
printf '  Gym          http://localhost:%s/gym/\n' "$PORT"
printf '  Admin inbox  http://localhost:%s/admin.html\n\n' "$PORT"
printf '  Ctrl+C stops the server.\n\n'

exec node server/server.js
