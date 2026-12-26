#!/bin/sh
# Rebuild ../baked. Needs a C compiler and Python with Pillow and numpy. Optional argument: quality (default 256).
set -e
cd "$(dirname "$0")"
mkdir -p raw ../baked
cc -w -O3 -march=native -fno-math-errno -o raw/bake bake.c -lm -lpthread
raw/bake "${1:-256}"
python3 pack.py
