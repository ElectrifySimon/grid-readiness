#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 build.py
rm -rf gated
npx --yes staticrypt@3.5.4 build/index.html -p gridreadiness -d gated --remember 0 --short
cp -r vendor gated/
mkdir -p gated/data
cp data/countries.geo.json gated/data/
echo "--- gated tree ---"
find gated -maxdepth 2 -type f | sort | head -20
