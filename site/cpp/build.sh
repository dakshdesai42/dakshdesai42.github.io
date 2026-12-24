#!/bin/sh
# Rebuild src/pathfinder.wasm. Needs Zig (pip install ziglang, or ziglang.org).
set -e
cd "$(dirname "$0")"
${ZIG:-python3 -m ziglang} c++ --target=wasm32-wasi -mexec-model=reactor \
  -std=c++17 -O3 -fno-exceptions -fno-rtti -Wall -Wextra -s \
  router.cpp -o ../src/pathfinder.wasm
ls -l ../src/pathfinder.wasm
