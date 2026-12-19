#!/bin/bash
set -eu
cd "$(dirname "$0")"
out=../runs/soundings
node -e "import('./sources.mjs').then(m=>m.freeze())"
pids=()
for k in bow glass ice pearl;do
 node render.mjs "$k" >"$out/$k.log" 2>&1 &
 pids+=($!)
done
ffmpeg -loglevel error -y -i ../runs/plasma-v1/Under-the-Salt.wav -f f32le "$out/salt.raw"
for i in 0 1 2;do
 (../.venv/bin/python harmony.py "$i" && ffmpeg -loglevel error -y -f f32le -ar 12000 -ac 2 -i "$out/${i}veil.low" -ar 48000 -f f32le "$out/${i}choir.raw") &
 pids+=($!)
done
for p in "${pids[@]}";do wait "$p";done
node audit.mjs
for i in 0 1 2; do node print.mjs "$i"; done
