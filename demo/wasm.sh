#!/bin/sh
# Needs blood, plus clang and wasm-ld from LLVM (`brew install llvm lld` on macOS).
set -eu
cd "$(dirname "$0")/.."
if command -v brew >/dev/null; then
    PATH="$(brew --prefix llvm)/bin:$(brew --prefix lld)/bin:$PATH"
fi
PATH="$HOME/.blood/bin:$PATH"
blood build cube --cdylib --release --target wasm32-unknown-unknown -o demo/cube.wasm
