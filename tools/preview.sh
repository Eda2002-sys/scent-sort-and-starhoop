#!/bin/sh
# Uploads the current builds as development previews. The public GitHub Pages release is not touched.
# Preview links ask for a Vercel login; NAME-dev.vercel.app is the open address of the first upload.
set -e
cd "$(dirname "$0")/.."
node tools/build.mjs >/dev/null
for g in scent-sort starhoop; do
  [ -z "$1" ] || [ "$1" = "$g" ] || continue
  (cd "dist/$g" && vercel link --yes --scope edashn2002-7820s-projects --project "$g-dev" >/dev/null 2>&1 && vercel deploy --yes --scope edashn2002-7820s-projects 2>/dev/null | grep -oE "$g-[a-z0-9-]+\.vercel\.app" | head -1 | sed "s,^,https://,")
done
