#!/usr/bin/env bash
# Usage: tools/map/extract.sh [YYYYMMDD]   (requires: brew install pmtiles)
set -euo pipefail

BUILD="${1:-$(date +%Y%m%d)}"
BBOX="20.85,52.10,21.15,52.35"
OUT="$(cd "$(dirname "$0")/../.." && pwd)/apps/decoder/assets/map/warsaw.pmtiles"

mkdir -p "$(dirname "$OUT")"
pmtiles extract "https://build.protomaps.com/${BUILD}.pmtiles" "$OUT" --bbox="$BBOX"
ls -lh "$OUT"
