#!/usr/bin/env node
// ADS-FIX (2026-12-10). AdSense review fixes for tool build output. Safe to run many times.
// 1. Removes the AdSense loader from every 404.html. Google does not allow ads on error pages.
// 2. Replaces old sentences on per-tool privacy pages that say the site has no ads, no analytics
//    or no cookie banner. Data: scripts/ads-fix.json ("privacy").
// 3. Applies small text fixes to tool pages. Data: scripts/ads-fix.json ("pages").
// 4. Removes the AdSense loader from every page of the tools in scripts/ads-fix.json ("noAds").
// Run after scripts/site-shell.mjs whenever tool builds are copied in.
// briefs/inject_adsense.py adds the loader to 404 pages again, and a tool rebuild brings the old
// privacy text back. This script undoes both.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const data = JSON.parse(await readFile(path.join(root, 'scripts/ads-fix.json'), 'utf8'));
const loader = /<script\b[^>]*adsbygoogle\.js[^>]*>\s*<\/script>\n?/g;
const dated = /Last updated: (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, 2026/;
let errorPages = 0, privacyPages = 0, toolPages = 0, noAdsPages = 0;

async function findPages(dir, wanted) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await findPages(file, wanted));
    else if (wanted(entry.name)) found.push(file);
  }
  return found;
}
const find404 = dir => findPages(dir, name => name === '404.html');

for (const file of await find404(root)) {
  const before = await readFile(file, 'utf8');
  const html = before.replace(loader, '');
  if (html !== before) { await writeFile(file, html); errorPages++; }
}

// Group the rules by page so each page is read and written once.
const byFile = new Map();
for (const rule of data.privacy) {
  for (const slug of rule.files) {
    const file = path.join(root, slug, 'privacy/index.html');
    if (!byFile.has(file)) byFile.set(file, []);
    byFile.get(file).push(rule);
  }
}
for (const [file, rules] of byFile) {
  const before = await readFile(file, 'utf8');
  let html = before;
  for (const rule of rules) {
    if (html.includes(rule.from)) html = html.split(rule.from).join(rule.to);
    else if (!html.includes(rule.to)) throw new Error(`Text to replace not found in ${path.relative(root, file)}: ${rule.from.slice(0, 60)}`);
  }
  // The page text changed, so its date changes too.
  html = html.replace(dated, `Last updated: ${data.updated}`);
  if (html !== before) { await writeFile(file, html); privacyPages++; }
}

for (const rule of data.pages) {
  const file = path.join(root, rule.file);
  const before = await readFile(file, 'utf8');
  if (before.includes(rule.to)) continue;
  if (!before.includes(rule.from)) throw new Error(`Text to replace not found in ${rule.file}: ${rule.from.slice(0, 60)}`);
  await writeFile(file, before.split(rule.from).join(rule.to));
  toolPages++;
}

for (const slug of data.noAds) {
  for (const file of await findPages(path.join(root, slug), name => name.endsWith('.html'))) {
    const before = await readFile(file, 'utf8');
    const html = before.replace(loader, '');
    if (html !== before) { await writeFile(file, html); noAdsPages++; }
  }
}

console.log(`site-ads-fix: loader removed from ${errorPages} error pages, privacy text fixed on ${privacyPages} pages, text fixed on ${toolPages} tool pages, loader removed from ${noAdsPages} no-ads pages.`);
