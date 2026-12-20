#!/bin/zsh
set -eu
if [[ -x "${0:A:h}/../Start-Sonic.command" ]]; then exec "${0:A:h}/../Start-Sonic.command" "arrange/"; fi
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if curl -sf http://127.0.0.1:8792/health >/dev/null; then
 open http://127.0.0.1:8792/
 exit
fi
if [[ ! -f ../runs/soundings/wave.json ]]; then
 bash build.sh
fi
(sleep 1;open http://127.0.0.1:8792/) &
exec node server.mjs
