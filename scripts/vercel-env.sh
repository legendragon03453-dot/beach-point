#!/usr/bin/env bash
# Envia as chaves do .env.local para a Vercel (produção e prévia).
# Uso, dentro da pasta site:  bash scripts/vercel-env.sh
set -e
cd "$(dirname "$0")/.."
KEYS="SUPABASE_URL SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY MP_PUBLIC_KEY MP_ACCESS_TOKEN SUPERFRETE_TOKEN STORE_CEP BLING_CLIENT_ID BLING_CLIENT_SECRET"
for k in $KEYS; do
  v=$(grep -E "^$k=" .env.local | head -1 | cut -d= -f2-)
  [ -z "$v" ] && { echo "· $k vazio, pulando"; continue; }
  for envname in production preview; do
    vercel env rm "$k" "$envname" -y >/dev/null 2>&1 || true
    printf '%s' "$v" | vercel env add "$k" "$envname" >/dev/null
  done
  echo "✓ $k"
done
echo "Pronto. Agora rode: vercel deploy --prod"
