#!/bin/bash
set -e
export PATH="$HOME/node22/bin:/usr/local/bin:/usr/bin:/bin"
ORIGEN="/mnt/c/Users/JLPA/Desktop/portal web"
if [ -z "$NETLIFY_AUTH_TOKEN" ]; then echo "Falta NETLIFY_AUTH_TOKEN: usa scripts/publicar-netlify.ps1"; exit 1; fi
export NETLIFY_SITE_ID="508069a5-b919-4b30-a728-02d69e1a6229"

mkdir -p ~/portal
rsync -a --delete --exclude node_modules --exclude .next --exclude .data --exclude .env.local \
  --exclude diseno --exclude tsconfig.tsbuildinfo --exclude .netlify --exclude .lock-instalado "$ORIGEN/" ~/portal/ 2>/dev/null \
  || { rm -rf ~/portal/{app,components,lib,public,scripts,supabase}; tar -C "$ORIGEN" --exclude=./node_modules --exclude=./.next --exclude=./.data --exclude=./.env.local --exclude=./diseno --exclude=./tsconfig.tsbuildinfo --exclude=./.netlify -cf - . | tar -C ~/portal -xf -; }
cd ~/portal
if [ ! -d node_modules ] || ! cmp -s package-lock.json .lock-instalado 2>/dev/null; then
  npm ci --no-audit --no-fund && cp package-lock.json .lock-instalado
fi
NETLIFY="netlify"; command -v netlify >/dev/null || NETLIFY="npx --yes netlify-cli"

if [ "$1" = "--subir" ]; then
  $NETLIFY deploy --build --prod
else
  $NETLIFY build
fi
