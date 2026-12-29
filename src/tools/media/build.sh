#!/bin/sh
set -eu
cd "$(dirname "$0")"
export RUSTFLAGS="${RUSTFLAGS:-} --remap-path-prefix=$HOME=/build"
cargo build --locked --release --target wasm32-unknown-unknown
install -m 644 target/wasm32-unknown-unknown/release/parkan_nav.wasm ../../web/media/nav.wasm
python3 notices.py
