#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
if [[ ${1:-} == "smoobu-e2e" ]]; then
  AUTH_PORT=${AUTH_PORT:-4397}
  PUBLIC_ORIGIN=https://staging.chez-nours.com
  SMOOBU_TEST_CHECKOUT=true
  SMOOBU_GUEST_CHECKOUT=true
  # Smoobu returns the account-specific direct channel ID when reading reservations.
  SMOOBU_DIRECT_CHANNEL_ID=${SMOOBU_DIRECT_CHANNEL_ID:?Set the direct channel ID from your private Smoobu configuration}
  SMOOBU_READ_ONLY_ENV_FILE=${SMOOBU_READ_ONLY_ENV_FILE:-"$HOME/.config/chez-nours/smoobu-test.env"}
  SMOOBU_STRIPE_TEST_ENV_FILE=${SMOOBU_STRIPE_TEST_ENV_FILE:-"$PWD/.env.local"}
  SMOOBU_STRIPE_WEBHOOK_SECRET_FILE=${SMOOBU_STRIPE_WEBHOOK_SECRET_FILE:-"$PWD/server/.tmp/smoobu-stripe-dashboard-whsec"}
fi
port=${AUTH_PORT:-4396}
origin=${PUBLIC_ORIGIN:-http://127.0.0.1:$port}
postgres_bin=${POSTGRES_BIN:-}
if [[ -z $postgres_bin ]]; then
  if postgres=$(command -v postgres); then
    postgres_bin=$(dirname "$postgres")
  elif command -v brew >/dev/null; then
    postgres_bin="$(brew --prefix postgresql@16)/bin"
  fi
fi

if [[ -z $postgres_bin || ! -x "$postgres_bin/postgres" || ! -x "$postgres_bin/pg_ctl" || ! -x "$postgres_bin/initdb" ]]; then
  echo 'PostgreSQL server binaries are required. Set POSTGRES_BIN to the directory containing pg_ctl and initdb.' >&2
  exit 1
fi
pg_ctl="$postgres_bin/pg_ctl"
initdb="$postgres_bin/initdb"

work_dir=$(mktemp -d /tmp/chez-nours-preview.XXXXXX)
server_pid=

cleanup() {
  trap '' HUP INT TERM
  if [[ -n $server_pid ]]; then
    kill -TERM "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  if [[ -f "$work_dir/data/postmaster.pid" ]] && ! "$pg_ctl" -D "$work_dir/data" -m fast -w stop >/dev/null; then
    printf 'PostgreSQL did not stop. Preview data kept at %s\n' "$work_dir" >&2
    return
  fi
  rm -rf -- "$work_dir"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

"$initdb" -D "$work_dir/data" --username=postgres --auth=trust --encoding=UTF8 --no-locale >/dev/null
"$pg_ctl" -D "$work_dir/data" -l "$work_dir/postgres.log" -o "-h '' -k $work_dir" -w start >/dev/null
database_url=$(node -p '"postgresql://postgres@localhost/postgres?host=" + encodeURIComponent(process.argv[1])' "$work_dir")

if [[ ${SMOOBU_GUEST_CHECKOUT:-false} == true ]]; then
  printf 'Staging checkout %s\n' "${origin%/}/"
else
  printf 'Local preview %s\n' "http://127.0.0.1:$port/?local-demo=1"
  if [[ $origin != "http://127.0.0.1:$port" ]]; then
    printf 'Tunnel preview %s\n' "${origin%/}/?local-demo=1"
  fi
fi
printf 'Owner fixture (from booking/)\n'
printf '  AUTH_STATE_DIRECTORY=%q npm run demo:owner-password\n' "$work_dir/auth"
printf '  AUTH_STATE_DIRECTORY=%q npm run demo:owner-totp\n' "$work_dir/auth"
env -i "PATH=$PATH" "HOME=$HOME" \
  AUTH_HOST=127.0.0.1 "AUTH_PORT=$port" "AUTH_STATE_DIRECTORY=$work_dir/auth" \
  LOCAL_TUNNEL_PREVIEW=true "PUBLIC_ORIGIN=$origin" \
  "SMOOBU_READ_ONLY_ENV_FILE=${SMOOBU_READ_ONLY_ENV_FILE:-}" \
  "SMOOBU_TEST_CHECKOUT=${SMOOBU_TEST_CHECKOUT:-false}" "SMOOBU_TEST_ISOLATED=${SMOOBU_TEST_ISOLATED:-false}" \
  "SMOOBU_GUEST_CHECKOUT=${SMOOBU_GUEST_CHECKOUT:-false}" \
  "SMOOBU_GUEST_DEPOSIT_MINOR=${SMOOBU_GUEST_DEPOSIT_MINOR:-3000}" \
  "SMOOBU_DEPOSIT_ADDON_ID=${SMOOBU_DEPOSIT_ADDON_ID:-}" \
  "SMOOBU_GUEST_OTP=${SMOOBU_GUEST_OTP:-false}" \
  "SMOOBU_AIRBNB_STAYS=${SMOOBU_AIRBNB_STAYS:-false}" \
  ${SMOOBU_GUIDE_PDF_DIRECTORY:+"SMOOBU_GUIDE_PDF_DIRECTORY=$SMOOBU_GUIDE_PDF_DIRECTORY"} \
  ${CHEZ_NOURS_GUIDE_CREDENTIALS_FILE:+"CHEZ_NOURS_GUIDE_CREDENTIALS_FILE=$CHEZ_NOURS_GUIDE_CREDENTIALS_FILE"} \
  "SMOOBU_DIRECT_CHANNEL_ID=${SMOOBU_DIRECT_CHANNEL_ID:-}" \
  "SMOOBU_STRIPE_TEST_ENV_FILE=${SMOOBU_STRIPE_TEST_ENV_FILE:-}" \
  ${SMOOBU_STRIPE_WEBHOOK_SECRET_FILE:+"SMOOBU_STRIPE_WEBHOOK_SECRET_FILE=$SMOOBU_STRIPE_WEBHOOK_SECRET_FILE"} \
  POSTGRES_RUNTIME_ENABLED=true "POSTGRES_CONFIG_DATABASE_URL=$database_url" \
  node server/main.mjs &
server_pid=$!
wait "$server_pid"
