#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://127.0.0.1:${SONIC_PORT:-8801}"
destination="$url/${1:-}"
active(){ curl -fs --max-time 2 "$url/health" | grep -q 'Sonic Laboratory portal v1' }
if active; then
  open "$destination"
  exit 0
fi
echo "Sonic Laboratory at $url/ · Leave this window open. Control C stops the studio."
(for i in {1..60}; do if active; then open "$destination"; exit 0; fi; sleep .25; done) &
exec /usr/bin/caffeinate -i node portal/server.mjs
