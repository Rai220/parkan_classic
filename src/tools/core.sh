#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export RUSTFLAGS="${RUSTFLAGS:-} --remap-path-prefix=$HOME=/build"
cargo build --locked --manifest-path core/Cargo.toml --target wasm32-unknown-unknown --release
cp core/target/wasm32-unknown-unknown/release/parkan_web.wasm web/core.wasm
