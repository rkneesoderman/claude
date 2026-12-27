#!/bin/sh
# Compiles the physics to WebAssembly and wraps it in .js files the page can load.
set -e; cd "$(dirname "$0")"
for f in solver toys jelly sand; do
  src=$f; def=; [ $f = sand ] && src=solver && def=-DSAND # kinetic sand is the press solver with its own law
  clang --target=wasm32 -O3 -ffast-math -msimd128 -mbulk-memory -nostdlib -ffreestanding -fno-builtin-memset -fno-builtin-memcpy \
    -Wl,--no-entry -Wl,--export-dynamic -Wl,-z,stack-size=65536 $def -o /tmp/$f.wasm $src.c
  printf 'self.%s_WASM="%s";\n' "$(echo $f | tr a-z A-Z)" "$(base64 -w0 /tmp/$f.wasm)" > $f.wasm.js
  ls -la /tmp/$f.wasm
done
