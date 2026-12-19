#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export MONTAGE_HOME="${MONTAGE_HOME:-${PWD:h}}"
port="${MONTAGE_PORT:-8800}"
url="http://127.0.0.1:$port"
if curl --max-time 2 -sf "$url/montage-health" | grep -q "Crossings Montage v1"; then
  open "$url/"
  exit 0
fi
if [[ ! -f "$MONTAGE_HOME/runs/crossings/catalog.json" || ! -x "$MONTAGE_HOME/.venv/bin/python" ]]; then
  echo "Crossings catalog or Python environment missing in $MONTAGE_HOME"
  exit 1
fi
echo "Opening Montage at $url. Keep this window open. Press Control C to stop."
exec /usr/bin/caffeinate -i "$MONTAGE_HOME/.venv/bin/python" -u "$PWD/server.py"
