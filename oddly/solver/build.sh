#!/bin/sh
# Compiles solver.c to WebAssembly and wraps it as solver.wasm.js, which the page loads.
set -e; cd "$(dirname "$0")"
clang --target=wasm32 -O3 -ffast-math -msimd128 -mbulk-memory -nostdlib -ffreestanding -fno-builtin-memset -fno-builtin-memcpy \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,-z,stack-size=65536 -o /tmp/solver.wasm solver.c
printf 'self.SOLVER_WASM="%s";\n' "$(base64 -w0 /tmp/solver.wasm)" > solver.wasm.js
ls -la /tmp/solver.wasm
