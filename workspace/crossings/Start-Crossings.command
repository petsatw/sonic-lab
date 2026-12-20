#!/bin/zsh
set -eu
if [[ -x "${0:A:h}/../Start-Sonic.command" ]]; then exec "${0:A:h}/../Start-Sonic.command" "crossings/"; fi
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if curl -sf http://127.0.0.1:8798/catalog.json >/dev/null; then
  open http://127.0.0.1:8798/
  exit
fi
(sleep 1; open http://127.0.0.1:8798/) &
exec node server.mjs
