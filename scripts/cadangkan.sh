#!/usr/bin/env bash
# Salin basis data tanpa menghentikan aplikasi. Pakai: ./scripts/cadangkan.sh [FOLDER]
set -euo pipefail
cd "$(dirname "$0")/.."

folder="${1:-cadangan}"
berkas="$folder/calyzr-$(date +%Y%m%d-%H%M%S).db"
umask 077
mkdir -p "$folder"

trap 'rm -f "$berkas.sementara"' EXIT
docker compose exec -T calyzr node server/src/cli.ts cadangkan >"$berkas.sementara"
mv "$berkas.sementara" "$berkas"
echo "Tersimpan: $berkas ($(du -h "$berkas" | cut -f1))"
