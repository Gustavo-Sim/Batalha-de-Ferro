#!/bin/sh
# Regenera os atlas de sprites a partir do codigo-fonte (ver public/assets/README.md)
set -e
cd "$(dirname "$0")/.."
TOOLS=/tmp/fa-canvas
if [ ! -d "$TOOLS/node_modules/canvas" ]; then
  echo "Instalando node-canvas em $TOOLS ..."
  mkdir -p "$TOOLS" && cd "$TOOLS" && npm init -y >/dev/null 2>&1 && npm i canvas@2
  cd - >/dev/null
fi
npx esbuild tools/gen-assets.ts --bundle --platform=node --external:canvas --outfile=/tmp/fa-gen/gen.cjs
NODE_PATH="$TOOLS/node_modules" node /tmp/fa-gen/gen.cjs
