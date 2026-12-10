#!/usr/bin/env python3
"""Static checks for ADS-FIX (2026-12-10). No network. Exits 1 on the first failure.
1. No 404 page loads AdSense. Google does not allow ads on error pages.
2. No page shows an empty "Advertisement" box.
3. Per-tool privacy pages do not say the site has no ads, no analytics or no cookie banner. Tool page text fixes are in place.
4. Every sitemap page still loads AdSense.
5. A repeat run of scripts/site-ads-fix.mjs changes nothing."""
import hashlib, json, re, subprocess, sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
# Owner decision pending: the galactic tool was built as a kids' tool with no ads. Its privacy page
# stays as it is until the owner decides whether that tool keeps the AdSense loader.
PENDING = {'standard-galactic-alphabet-translator'}
OLD_CLAIMS = re.compile(r'sets no advertising or analytics cookies|no cookie banner of its own|no other cookie banner|'
                        r'does not use analytics or ads|currently has no ads|this page will say so and name the provider', re.I)


def fail(msg):
  print('FAIL', msg)
  sys.exit(1)


pages = [p for p in root.rglob('*.html') if not any(part.startswith('.') or part == 'node_modules' for part in p.relative_to(root).parts)]

errors = [p for p in pages if p.name == '404.html']
for p in errors:
  if 'adsbygoogle' in p.read_text(encoding='utf-8'):
    fail(f'AdSense loader on an error page: {p.relative_to(root)}')
print(f'PASS 1: no AdSense loader on {len(errors)} error pages')

for p in pages:
  s = p.read_text(encoding='utf-8')
  if 'class="ad-slot"' in s or re.search(r'>\s*Advertisement\s*<', s):
    fail(f'empty ad box: {p.relative_to(root)}')
print(f'PASS 2: no empty ad box on {len(pages)} pages')

# The hand-built calculators made a floating total link at the bottom of phone screens.
# A bottom anchor ad would sit next to it, so it stays hidden (ADS-2 rule).
kits = sorted(root.glob('*/kit.css'))
for p in kits:
  if re.search(r'\.mini-total\s*\{\s*display:\s*flex', p.read_text(encoding='utf-8')):
    fail(f'floating total link shown on phones: {p.relative_to(root)}')
print(f'PASS 2b: no floating total link on phones in {len(kits)} hand-built calculators')

data = json.loads((root / 'scripts/ads-fix.json').read_text(encoding='utf-8'))
listed = 0
for rule in data['privacy']:
  for slug in rule['files']:
    s = (root / slug / 'privacy/index.html').read_text(encoding='utf-8')
    if rule['from'] in s or rule['to'] not in s:
      fail(f'privacy fix not applied: {slug}')
    listed += 1
for rule in data.get('pages', []):
  s = (root / rule['file']).read_text(encoding='utf-8')
  if rule['to'] not in s or s.count(rule['to']) != 1:
    fail(f'page fix not applied once: {rule["file"]}')
  listed += 1
checked = 0
for p in sorted(root.glob('*/privacy/index.html')):
  slug = p.parts[-3]
  if slug in PENDING:
    continue
  m = OLD_CLAIMS.search(p.read_text(encoding='utf-8'))
  if m:
    fail(f'old claim on {slug}/privacy/: {m.group(0)}')
  checked += 1
print(f'PASS 3: {listed} text fixes applied; {checked} per-tool privacy pages free of old claims ({len(PENDING)} waits for the owner)')

ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
count = 0
for sm in [root / 'sitemap.xml', *sorted(root.glob('*/sitemap-0.xml'))]:
  for loc in ET.parse(sm).getroot().iter(ns + 'loc'):
    f = root / urlsplit(loc.text).path.strip('/') / 'index.html'
    if 'adsbygoogle.js' not in f.read_text(encoding='utf-8'):
      fail(f'sitemap page without the AdSense loader: {loc.text}')
    count += 1
print(f'PASS 4: AdSense loader on all {count} sitemap pages')


def digest():
  return {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in pages}


before = digest()
out = subprocess.check_output(['node', 'scripts/site-ads-fix.mjs'], cwd=root, text=True).strip()
if digest() != before:
  fail('repeat run of site-ads-fix.mjs changed files')
print('PASS 5: repeat run changes nothing;', out)
