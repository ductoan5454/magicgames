#!/usr/bin/env bash
# Runs a k6 load scenario (default: smoke) against BASE_URL using the official k6 container.
# NEVER point this at production or third-party sites without written permission.
#   BASE_URL=http://127.0.0.1:3000 scripts/benchmark.sh baseline
set -euo pipefail
cd "$(dirname "$0")/.."
scenario="${1:-smoke}"
BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"
mkdir -p test-results
docker run --rm --network host -u "$(id -u)" -v "$PWD/tests/load:/scripts:ro" -v "$PWD/test-results:/out" \
  -e BASE_URL="$BASE_URL" -e SCENARIO="$scenario" grafana/k6:latest run --summary-export "/out/k6-$scenario.json" /scripts/portal.js
