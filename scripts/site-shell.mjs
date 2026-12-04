#!/usr/bin/env node
// One Bingemind header, trust block and feedback line on every tool page and the hub.
// Run after scripts/site-seo.mjs. Safe to run many times: finished pages are skipped.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { hubCards, hubTransform, isPolicyOr404, transformToolPage } from './bm-shell.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const rootOnly = new Set(['about', 'contact', 'privacy', 'terms', 'services', 'tools', 'abhishek-mishra', 'js', 'img', 'fonts', 'favicon_io', 'media', 'screenshots', 'scripts', 'tests']);

const hubFile = path.join(root, 'tools/index.html');
const cards = hubCards(await readFile(hubFile, 'utf8'));
if (cards.length < 46) throw new Error('hub cards found: ' + cards.length);
const names = new Map(cards.map(c => [c.slug, c.name]));

let scanned = 0, headers = 0, trusts = 0, hub = 0;

async function walk(dir, slug) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { await walk(file, slug); continue; }
    if (!entry.name.endsWith('.html')) continue;
    const rel = path.relative(root, file);
    const before = await readFile(file, 'utf8');
    scanned++;
    if (!names.has(slug)) throw new Error('no hub card for ' + slug);
    const policy = isPolicyOr404(rel);
    const result = transformToolPage(before, { slug, name: names.get(slug), isToolHome: rel === slug + '/index.html', policy });
    if (!result.changed) continue;
    await writeFile(file, result.html);
    headers++;
    if (!policy && result.html.includes('<!-- bm-trust v1 -->')) trusts++;
  }
}

for (const entry of await readdir(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules' || rootOnly.has(entry.name)) continue;
  const slug = entry.name;
  try { await readFile(path.join(root, slug, 'index.html')); } catch { continue; }
  await walk(path.join(root, slug), slug);
}

const hubBefore = await readFile(hubFile, 'utf8');
const hubResult = hubTransform(hubBefore);
if (hubResult.changed) { await writeFile(hubFile, hubResult.html); hub = 1; }

console.log(`site-shell: scanned ${scanned} HTML, header set on ${headers} pages, trust added to ${trusts} pages, hub ${hub}.`);
