#!/bin/sh
# bake.sh [atlas size] [samples]
set -e
cd "$(dirname "$0")"
export ASSETS="${ASSETS:-$PWD/raw/assets}"
mkdir -p raw
[ -d raw/venv ] || { python3 -m venv raw/venv; raw/venv/bin/pip install -q bpy scipy pillow requests oidn tbb; }
raw/venv/bin/python fetch.py
raw/venv/bin/python bake.py raw/baked "${1:-4096}" "${2:-24}"
[ -d raw/node_modules ] || npm i --prefix raw meshoptimizer@1.3.0
MESHOPT="$PWD/raw/node_modules/meshoptimizer" node lite.js raw/baked   # small versions for headsets and phones
raw/venv/bin/python lite.py raw/baked
rm -rf ../baked; cp -r raw/baked ../baked
