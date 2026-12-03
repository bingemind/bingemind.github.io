#!/usr/bin/env node
// SEO-4. Adds page-specific worked text to variant pages and rewrites a few templated sentences.
// Safe to run many times. Data: scripts/seo-4.json (url -> { anchor, html, replace: [[from, to]] }).
// Run after scripts/site-seo.mjs, site-seo-2.mjs and site-seo-3.mjs whenever tool builds are copied in.
// The new text is not in sites/<tool>/src. A rebuild of a tool removes it until this script runs again.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const data = JSON.parse(await readFile(path.join(root, 'scripts/seo-4.json'), 'utf8'));
const open = '<!-- bm-seo4 v1 -->', close = '<!-- /bm-seo4 -->';
let inserted = 0, replaced = 0;
for (const [url, entry] of Object.entries(data)) {
  const file = path.join(root, url, 'index.html');
  const before = await readFile(file, 'utf8');
  let html = before;
  for (const [from, to] of entry.replace) {
    if (html.includes(from)) { html = html.split(from).join(to); replaced++; }
    else if (!html.includes(to)) throw new Error(`Text to replace not found in ${url}: ${from.slice(0, 60)}`);
  }
  // Drop an earlier insert, then add the current one right before the anchor.
  const start = html.indexOf(open), end = html.indexOf(close);
  if (start !== -1 && end > start) html = html.slice(0, start) + html.slice(end + close.length);
  if (html.split(entry.anchor).length !== 2) throw new Error(`Anchor must appear exactly once in ${url}: ${entry.anchor}`);
  html = html.replace(entry.anchor, () => `${entry.html}${entry.anchor}`);
  inserted++;
  if (html !== before) await writeFile(file, html);
}
console.log(`SEO-4: ${inserted} pages with new text, ${replaced} sentences rewritten`);
