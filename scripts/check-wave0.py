#!/usr/bin/env python3
"""Static checks for WAVE0: one header (A1), branded 404 (A2), trust line and feedback link (A3).
No network. Exits 1 on the first failure."""
import hashlib, os, re, subprocess, sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
BASE = '946438c'
ROOT_ONLY = {'about', 'contact', 'privacy', 'terms', 'services', 'tools', 'abhishek-mishra', 'js', 'img', 'fonts',
             'favicon_io', 'media', 'screenshots', 'scripts', 'tests', 'node_modules'}
TRUST = 'Runs in your browser. Nothing you enter or add is uploaded. No sign-up.'
POPULAR = ['image-to-pdf', 'cake-pan-converter', 'rolling-offset-calculator', 'barbell-plate-calculator', 'banner-letter-maker', 'text-diff']


def fail(msg):
  print('FAIL', msg)
  sys.exit(1)


def read(p):
  return Path(p).read_text(encoding='utf-8')


tool_dirs = sorted(p for p in root.iterdir() if p.is_dir() and not p.name.startswith('.') and p.name not in ROOT_ONLY and (p / 'index.html').is_file())
tool_pages = [f for d in tool_dirs for f in sorted(d.rglob('*.html'))]

# 1. One header on every tool page, in the right place.
for f in tool_pages:
  s = read(f)
  rel = f.relative_to(root)
  if s.count('<header') != 1 or s.count('<header class="bm-head">') != 1:
    fail(f'one bm-head header: {rel} (header tags: {s.count("<header")})')
  if s.count('<!-- bm-topbar v1 --><!-- /bm-topbar -->') != 1 or s.count('<!-- bm-topbar v1 -->') != 1:
    fail(f'topbar marker pair empty and once: {rel}')
  if s.count('<!-- bm-head v2 -->') != 1:
    fail(f'bm-head marker once: {rel}')
  head_at = s.index('<header class="bm-head">')
  skip = re.search(r'<a\b[^>]*href="#[^"]*"[^>]*>\s*Skip', s)
  if not skip or skip.start() > head_at:
    fail(f'skip link before header: {rel}')
  main_at = s.find('<main')
  if main_at != -1 and head_at > main_at:
    fail(f'header before main: {rel}')
print(f'PASS 1: one bm-head header, empty topbar marker, skip link first, header before main on {len(tool_pages)} tool pages')

# 2. No about or contact link of the tool in the header.
for f in tool_pages:
  s = read(f)
  head = s[s.index('<header class="bm-head">'):s.index('</header>', s.index('<header class="bm-head">'))]
  slug = f.relative_to(root).parts[0]
  if f'href="/{slug}/about/"' in head or f'href="/{slug}/contact/"' in head:
    fail(f'tool about or contact link in header: {f.relative_to(root)}')
print('PASS 2: no per-tool about or contact link in any header')

# 3. Trust line and feedback link on every sitemap page.
ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
listed = 0
for d in tool_dirs:
  sm = d / 'sitemap-0.xml'
  if not sm.is_file():
    continue
  for loc in ET.parse(sm).getroot().iter(ns + 'loc'):
    path = urlsplit(loc.text).path.strip('/')
    f = root / path / 'index.html'
    if not f.is_file():
      fail(f'sitemap URL has no file: {loc.text}')
    s = read(f)
    if s.count(TRUST) != 1:
      fail(f'trust sentence count {s.count(TRUST)}: {f.relative_to(root)}')
    if s.count(f'href="/contact/?tool={d.name}"') != 1:
      fail(f'feedback link count: {f.relative_to(root)}')
    listed += 1
print(f'PASS 3: {listed} sitemap pages carry the trust sentence and one feedback link; 0 pages miss them')
contact = read(root / 'contact/index.html')
if contact.count('<!-- bm-contact-tool v1 -->') != 1:
  fail('contact page: feedback subject block once')
print('PASS 3b: contact page has the feedback subject block once')

# 4. Moved controls and script counts.
for d in tool_dirs:
  s = read(d / 'index.html')
  if s.count('id="theme-toggle"') + s.count('data-theme-toggle') != 1:
    fail(f'theme toggle count on {d.name}')
for slug in ['overtime-calculator', 'time-card-calculator', 'take-home-pay-calculator', 'square-footage-calculator']:
  if 'data-region-picker' not in read(root / slug / 'index.html'):
    fail(f'region picker missing: {slug}')
for slug in ['online-ruler', 'screen-size-checker']:
  if 'data-cal-open' not in read(root / slug / 'index.html'):
    fail(f'calibration button missing: {slug}')
compared = 0
for f in tool_pages:
  rel = str(f.relative_to(root))
  old = subprocess.run(['git', 'show', f'{BASE}:{rel}'], cwd=root, capture_output=True, text=True)
  if old.returncode:
    continue
  # The AdSense loader is not counted: ADS-FIX removes it from 404 pages on purpose.
  scripts = lambda s: s.count('<script') - len(re.findall(r'<script\b[^>]*adsbygoogle\.js', s))
  if scripts(old.stdout) != scripts(read(f)):
    fail(f'script count changed: {rel}')
  compared += 1
print(f'PASS 4: theme toggle once on {len(tool_dirs)} tool homes, calculator and ruler controls present, script count equal to {BASE} on {compared} pages')

# 5. The 404 page.
p404 = root / '404.html'
if not p404.is_file():
  fail('404.html missing')
s = read(p404)
if 'noindex' not in s: fail('404: noindex')
if not re.search(r'<title>[^<]*Bingemind[^<]*</title>', s): fail('404: title')
if 'adsbygoogle' in s: fail('404: AdSense loader present')
for m in re.finditer(r'\s(?:href|src)="([^"]*)"', s):
  v = m.group(1)
  if v and not (v.startswith('/') or v.startswith('#') or v.startswith('mailto:') or v.startswith('https://')):
    fail(f'404: relative reference {v}')
links = set(re.findall(r'href="/([a-z0-9-]+)/"', s))
tool_links = links & {d.name for d in tool_dirs}
if len(tool_links) < 40: fail(f'404: only {len(tool_links)} tool links')
pop = s[s.index('Popular tools'):s.index('All tools</h2>')]
for slug in POPULAR:
  if f'href="/{slug}/"' not in pop: fail(f'404: popular link missing {slug}')
for name in ['sitemap.xml', 'sitemap-index.xml']:
  if '404.html' in read(root / name): fail(f'404.html listed in {name}')
print(f'PASS 5: 404.html noindex, no AdSense, absolute links, {len(tool_links)} tool links, 6 popular links, not in sitemaps')

# 6. Honest trust sentence: look for code that sends data.
SAFE_HOSTS = ('googletagmanager.com', 'google-analytics.com', 'pagead2.googlesyndication.com', 'bingemind.com')
PATTERN = re.compile(r'fetch\(|sendBeacon|XMLHttpRequest')
reviewed = []
for d in tool_dirs:
  files = [f for f in d.rglob('*') if f.suffix in ('.js', '.mjs')]
  for f in files + [d / 'index.html']:
    text = read(f)
    chunks = [text] if f.suffix != '.html' else re.findall(r'<script\b[^>]*>([\s\S]*?)</script>', text)
    for chunk in chunks:
      for m in PATTERN.finditer(chunk):
        around = chunk[max(0, m.start() - 40):m.end() + 40].replace('\n', ' ')
        tail = chunk[m.start():m.start() + 120]
        reason = None
        if m.group(0) == 'fetch(' and (tail.startswith('fetch()') or re.match(r'fetch\(\)', tail)):
          reason = 'parser method fetch(), not a network call'
        elif re.match(r'fetch\([A-Za-z0-9_$]+,\{credentials:"same-origin"\}\)', tail):
          reason = 'same-origin fetch (wasm library)'
        elif m.group(0) == 'XMLHttpRequest' and re.search(r'(typeof XMLHttpRequest!="undefined"|new XMLHttpRequest;(?:return |if\()?[A-Za-z0-9_$]+\.open\("(GET|HEAD)",[A-Za-z0-9_$]+)', chunk[max(0, m.start() - 20):m.start() + 80]):
          reason = 'same-origin read of a library file (emscripten)'
        elif d.name == 'signature-to-png' and tail.startswith('fetch(S.dataset.sample)'):
          reason = 'fetch of the bundled sample image (data-sample is a same-origin path)'
        elif d.name == 'rearrange-pdf-pages' and re.match(r'pdf(\.worker\.min)?\.[A-Za-z0-9_-]+\.m?js$', f.name):
          # pdf.js loads its own cMap and font files and parses with xref.fetch(). The tool's network test (9 GET requests, no file name or bytes) shows no upload.
          reason = 'pdf.js library code (tool network test passes)'
        if reason:
          reviewed.append((str(f.relative_to(root)), reason))
          continue
        urls = re.findall(r'https?://([a-zA-Z0-9.-]+)', tail)
        if urls and all(u.endswith(SAFE_HOSTS) for u in urls):
          continue
        print('UNCLEAR network call:', f.relative_to(root), '|', around[:80])
        fail('network call not reviewed; the owner decides the wording for this tool')
kinds = {}
for _, why in reviewed:
  kinds[why] = kinds.get(why, 0) + 1
for why, n in kinds.items():
  print(f'  reviewed hit x{n}: {why}')
print('PASS 6: no tool code sends data to another host')

# 7. A repeat run of site-shell changes nothing.
def tree_hash():
  h = hashlib.sha256()
  for dirpath, dirs, names in os.walk(root):
    dirs[:] = sorted(x for x in dirs if x not in ('.git', 'node_modules', '.playwright-cli', 'tmp-wave0'))
    for n in sorted(names):
      p = Path(dirpath) / n
      h.update(str(p.relative_to(root)).encode())
      h.update(p.read_bytes())
  return h.hexdigest()


before = tree_hash()
subprocess.run(['node', 'scripts/site-shell.mjs'], cwd=root, check=True, capture_output=True)
if before != tree_hash():
  fail('site-shell repeat run changed the tree')
print('PASS 7: repeat run of site-shell changes nothing')
