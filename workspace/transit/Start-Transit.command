#!/bin/zsh
set -eu
if [[ -x "${0:A:h}/../Start-Sonic.command" ]]; then exec "${0:A:h}/../Start-Sonic.command" "transit/"; fi
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if curl -sf http://127.0.0.1:8795/line.json >/dev/null; then
  open http://127.0.0.1:8795/
  exit
fi
(sleep 1; open http://127.0.0.1:8795/) &
exec node server.mjs
