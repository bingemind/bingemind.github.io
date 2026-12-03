#!/usr/bin/env node
// Run after SEO-2. Only policy href values may change inside tool main bodies.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const rootOnly = new Set(['about', 'contact', 'privacy', 'terms', 'services', 'tools', 'abhishek-mishra', 'js', 'img', 'fonts', 'favicon_io', '_astro', 'scripts', 'node_modules']);
const policies = ['about', 'contact', 'privacy', 'terms'];
const copyPage = 'shakespeare-translator/modern-english-to-shakespeare/index.html';
const copyURL = 'https://bingemind.com/shakespeare-translator/modern-english-to-shakespeare';
const reference = await readFile(path.join(root, 'cake-pan-converter/index.html'), 'utf8');
const loader = reference.match(/<script[^>]*adsbygoogle\.js[^>]*><\/script>/)[0];
let adsense = 0, noindex = 0, links = 0, copyright = 0, duplicates = 0;
function policyTarget(href, file, tool) {
  const base = `https://bingemind.com/${path.relative(root, file)}`;
  const url = new URL(href, base);
  if (url.origin !== 'https://bingemind.com') return null;
  for (const name of policies) {
    if (url.pathname.replace(/\/(?:index\.html)?$/, '') === `/${tool}/${name}`) return `/${name}/${url.search}${url.hash}`;
  }
  return null;
}
function cleanFooter(footer) {
  // Existing copyright names are plain text. Preserve the trailing sentence.
  let updated = footer.replace(/((?:©|&copy;)\s*2026\s+)[^<.]+/g, '$1Bingemind');
  const seen = new Set();
  // Remove duplicate policy links, keeping the Cookie settings link and its group.
  updated = updated.replace(/<(nav|p|div)\b[^>]*>((?:(?!<(?:nav|p|div)\b)[\s\S])*?)<\/\1>/gi, (group, tag, body) => {
    const anchors = [...body.matchAll(/<a\b[^>]*\bhref=(["'])(.*?)\1[^>]*>[\s\S]*?<\/a>/gi)];
    const urls = anchors.map(m => m[2]);
    const rootLinks = urls.filter(url => policies.some(name => url === `/${name}/`));
    const cookies = anchors.filter(m => /\bdata-cookie-settings\b/.test(m[0]));
    const remainder = body.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, '').replace(/<\/?span\b[^>]*>/gi, '').replace(/[\s·|]/g, '');
    const removable = rootLinks.length === 4 && new Set(rootLinks).size === 4 && urls.length === 4 + cookies.length && cookies.length <= 1 && !remainder;
    if (removable && rootLinks.every(url => seen.has(url))) {
      return cookies.length ? group.replace(body, cookies[0][0]) : '';
    }
    rootLinks.forEach(url => seen.add(url));
    return group;
  });
  return updated;
}
async function walk(dir, tool) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { await walk(file, tool); continue; }
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const before = await readFile(file, 'utf8');
    let html = before;
    if (tool === 'standard-galactic-alphabet-translator' && entry.name === 'index.html' && !html.includes('adsbygoogle.js')) {
      if (!html.includes('</head>')) throw new Error(`Missing head: ${file}`);
      html = html.replace('</head>', `${loader}\n</head>`); adsense++;
    }
    if (path.relative(root, file) === copyPage) {
      const tags = /<meta\b(?=[^>]*\sname\s*=\s*(['"])robots\1)[^>]*>/gi;
      const robots = '<meta name="robots" content="noindex, follow">';
      const updated = tags.test(html) ? html.replace(tags, robots) : html.replace(/<head\b[^>]*>/i, head => `${head}\n${robots}`);
      if (updated !== html) noindex++;
      html = updated;
    }
    let changedLinks = false, changedCopyright = false, changedDuplicates = false;
    // Only <a href> values change. In-page "#..." links and <link> tags stay as they are.
    html = html.replace(/<a\b[^>]*>/gi, tag => tag.replace(/((?<![\w:-])href\s*=\s*)(["'])(.*?)\2/i, (attr, prefix, quote, href) => {
      if (href.trim().startsWith('#')) return attr;
      const target = policyTarget(href, file, tool);
      if (!target) return attr;
      changedLinks = true;
      return `${prefix}${quote}${target}${quote}`;
    }));
    // All other bytes inside main stay unchanged.
    html = html.split(/(<main\b[^>]*>[\s\S]*?<\/main>)/gi).map((part, i) => {
      if (i % 2) return part;
      return part.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, footer => {
        const updated = cleanFooter(footer);
        if (updated !== footer) {
          changedCopyright = /(?:©|&copy;)\s*2026\s+(?!Bingemind)[^<.]+/.test(footer);
          changedDuplicates = (updated.match(/<a\b/g) || []).length < (footer.match(/<a\b/g) || []).length;
        }
        return updated;
      });
    }).join('');
    links += Number(changedLinks); copyright += Number(changedCopyright); duplicates += Number(changedDuplicates);
    if (html !== before) await writeFile(file, html);
  }
}
// Fail before any writes if the required copy page is absent.
await readFile(path.join(root, copyPage), 'utf8');
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith('.') || rootOnly.has(entry.name)) continue;
  const dir = path.join(root, entry.name);
  if (!(await readdir(dir)).includes('index.html')) continue;
  await walk(dir, entry.name);
}
const sitemap = path.join(root, 'shakespeare-translator/sitemap-0.xml');
const before = await readFile(sitemap, 'utf8');
const xml = before.replace(/<url\b[^>]*>[\s\S]*?<\/url>/g, block => {
  const loc = block.match(/<loc>([\s\S]*?)<\/loc>/);
  return loc && loc[1].replace(/\/$/, '') === copyURL ? '' : block;
});
if (xml !== before) await writeFile(sitemap, xml);
console.log(`site-seo-3: adsense added to ${adsense} pages, noindex ${noindex}, policy links rewritten in ${links} files, copyright fixed in ${copyright} files, duplicate link sets removed in ${duplicates} files.`);
