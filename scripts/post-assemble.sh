#!/usr/bin/env bash
# Runs after briefs/assemble_bingemind.py has copied the tool builds and the hub.
# Order matters: each script assumes the ones above it already ran.
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/site-404.mjs
node scripts/site-footer.mjs
node scripts/site-seo.mjs
node scripts/site-seo-2.mjs
node scripts/site-seo-3.mjs
node scripts/site-seo-4.mjs
node scripts/site-shell.mjs
node scripts/site-ads-fix.mjs
python3 scripts/check-site.py
python3 scripts/check-wave0.py
python3 scripts/check-ads-fix.py
