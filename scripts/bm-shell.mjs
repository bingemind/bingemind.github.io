// Pure string functions for the one-header shell, the trust block and the 404 page.
// No file access and no imports. site-shell.mjs and site-404.mjs call these.

// Colors used: #fff #e5e7eb #111827 #374151 #2563eb (light); #0b0f17 #1f2937 #e5e7eb #d1d5db (dark).
// Dark rules also carry !important so they beat the light !important rules.
// !important on the header background, border, logo image and link font: a tool skin (retro) styles every <header> and must not change the shared one.
// Dark rules, written once. darkCss() adds a selector prefix to every selector.
const DARK_RULES = [
  ['.bm-head', 'background:#0b0f17!important;border-bottom-color:#1f2937!important;color:#e5e7eb'],
  ['.bm-head a,.bm-head .bm-crumb li', 'color:#d1d5db'],
  ['.bm-head .bm-logo,.bm-head .bm-crumb [aria-current="page"],.bm-head .bm-nav a[aria-current="page"]', 'color:#e5e7eb'],
  ['.bm-trust', 'border-color:#1f2937;color:#d1d5db'],
  ['.bm-trust a', 'color:#e5e7eb'],
];
const darkCss = prefix => DARK_RULES.map(([sel, decl]) => sel.split(',').map(x => prefix + ' ' + x).join(',') + '{' + decl + '}').join('');

export const HEAD_CSS = '<style>'
  + '.bm-head{position:static;background:#fff!important;border-bottom:1px solid #e5e7eb!important;color:#374151;font:15px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0;padding:0}'
  + '.bm-head *{box-sizing:border-box}'
  + '.bm-head .bm-head-in{display:flex;align-items:center;gap:8px;max-width:1120px;min-height:56px;margin:0 auto;padding:0 16px}'
  + '.bm-head a{color:#374151;text-decoration:none}'
  + '.bm-head a:hover{text-decoration:underline}'
  + '.bm-head a:focus-visible,.bm-head button:focus-visible,.bm-trust a:focus-visible{outline:2px solid #2563eb;outline-offset:2px}'
  + '.bm-head .bm-logo{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 6px;font-weight:700;color:#111827}'
  + '.bm-head .bm-logo img{display:block;width:32px;height:32px;border:0!important;border-radius:6px!important}'
  + '.bm-head a{font-family:inherit!important}'
  + '.bm-head .bm-crumb{flex:1;min-width:0}'
  + '.bm-head .bm-crumb ol{display:flex;align-items:center;margin:0;padding:0;list-style:none;min-width:0}'
  + '.bm-head .bm-crumb li{display:flex;align-items:center;min-width:0;margin:0;padding:0;color:#374151}'
  + '.bm-head .bm-crumb li+li:last-child{flex:1 1 auto}'
  + '.bm-head .bm-crumb li span[aria-hidden="true"]{padding:0 6px}'
  + '.bm-head .bm-crumb a{display:inline-flex;align-items:center;min-height:44px;min-width:44px}'
  + '.bm-head .bm-crumb [aria-current="page"]{display:block;color:#111827;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  + '.bm-head .bm-nav{display:none;align-items:center;gap:4px}'
  + '.bm-head .bm-nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 10px;border-radius:6px;white-space:nowrap}'
  + '.bm-head .bm-nav a[aria-current="page"]{color:#111827;font-weight:600}'
  + '.bm-head .bm-ctl{display:flex;align-items:center;gap:8px;margin-left:auto}'
  + '.bm-head .bm-ctl button{min-width:44px;min-height:44px}'
  + '.bm-trust{max-width:1120px;margin:0 auto;padding:16px;border-top:1px solid #e5e7eb;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#374151}'
  + '.bm-trust p{margin:0 0 4px}'
  + '.bm-trust a{color:#111827;text-decoration:underline;display:inline-block;padding:10px 0}'
  + '@media (max-width:479px){.bm-head .bm-logo span{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}}'
  + '.bm-head .hcal .chip-static{min-width:0}'
  + '@media (min-width:1100px){.bm-head .bm-nav{display:flex}}'
  + darkCss('html[data-theme="dark"]')
  + '@media (prefers-color-scheme:dark){' + darkCss('html:not([data-theme])') + '}'
  + '@media print{.bm-head,.bm-trust{display:none}}'
  + '</style>';

function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// crumbs: [{label, href}]. The last item has no href when it is the current page.
// controls: HTML moved from the old header. current: 'tools' on the hub.
// navLinks: extra in-page links ({href, label}) that go first in the nav.
export function headerHtml({ crumbs, controls, current, navLinks = [] }) {
  const logo = '<a class="bm-logo" href="/"><img src="/bingemindlogo-128.webp" width="32" height="32" alt=""><span>Bingemind</span></a>';
  const items = crumbs.map(c => c.href
    ? `<li><a href="${esc(c.href)}">${esc(c.label)}</a><span aria-hidden="true">›</span></li>`
    : `<li><span aria-current="page">${esc(c.label)}</span></li>`).join('');
  const crumb = crumbs.length ? `<nav class="bm-crumb" aria-label="Breadcrumb"><ol>${items}</ol></nav>` : '';
  const extra = navLinks.map(l => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join('');
  const all = `<a href="/tools/"${current === 'tools' ? ' aria-current="page"' : ''}>All tools</a>`;
  const nav = `<nav class="bm-nav" aria-label="Bingemind">${extra}${all}<a href="/about/">About</a><a href="/contact/">Contact</a></nav>`;
  return '<!-- bm-head v2 -->' + HEAD_CSS + '<header class="bm-head"><div class="bm-head-in">' + logo + crumb + nav
    + '<div class="bm-ctl">' + controls + '</div></div></header><!-- /bm-head -->';
}

export function trustHtml({ name, slug }) {
  return '<!-- bm-trust v1 --><aside class="bm-trust" aria-label="About this tool"><p>Runs in your browser. Nothing you enter or add is uploaded. No sign-up.</p>'
    + `<p>Missing something in ${esc(name)}? <a href="/contact/?tool=${esc(slug)}">Tell us</a>.</p></aside><!-- /bm-trust -->`;
}

// Per-tool about, contact, privacy, terms and 404 pages get the header but no trust block.
export function isPolicyOr404(relPath) {
  return /^[^/]+\/404\.html$/.test(relPath) || /^[^/]+\/(about|contact|privacy|terms)\/index\.html$/.test(relPath);
}


// Pages made with bm-head v1: swap in the v2 style and put the theme button last in .bm-ctl.
function upgradeHead(html) {
  if (!html.includes('<!-- bm-head v1 -->')) return { html, changed: false };
  let out = html.replace(/<!-- bm-head v1 --><style>[\s\S]*?<\/style>/, () => '<!-- bm-head v2 -->' + HEAD_CSS);
  out = out.replace(/(<div class="bm-ctl">)([\s\S]*?)(<\/div><\/div><\/header>)/, (all, a, ctl, c) => {
    const m = ctl.match(/<button\b[^>]*(?:id="theme-toggle"|data-theme-toggle)[^>]*>[\s\S]*?<\/button>/);
    return m ? a + ctl.replace(m[0], '') + m[0] + c : all;
  });
  return { html: out, changed: out !== html };
}

const TOPBAR = /<!-- bm-topbar v1 -->[\s\S]*?<!-- \/bm-topbar -->/g;

export function transformToolPage(html, { slug, name, isToolHome, policy = false }) {
  if (html.includes('<!-- bm-head v2 -->')) return { html, changed: false };
  if (html.includes('<!-- bm-head v1 -->')) return upgradeHead(html);
  const bars = html.match(TOPBAR) || [];
  if (bars.length !== 1) throw new Error('topbar count: ' + slug);
  const barStart = html.indexOf(bars[0]);
  const barEnd = barStart + bars[0].length;
  const after = html.slice(barEnd);
  const heads = after.match(/<header\b[\s\S]*?<\/header>/g) || [];
  if (heads.length !== 1) throw new Error('header count: ' + slug);
  const oldHeader = heads[0];
  let rest = oldHeader;
  const take = re => {
    const m = rest.match(re);
    if (!m) return '';
    rest = rest.replace(m[0], '');
    return m[0];
  };
  // Moved controls, in this order: theme button, region picker, calibration (chip and button).
  const theme = take(/<button\b[^>]*(?:id="theme-toggle"|data-theme-toggle)[^>]*>[\s\S]*?<\/button>/);
  const region = take(/<span data-region-picker><\/span>/);
  let cal = take(/<div class="hcal">(?:(?!<\/div>)[\s\S])*data-cal-open(?:(?!<\/div>)[\s\S])*<\/div>/);
  if (!cal) cal = take(/<button\b[^>]*data-cal-open[^>]*>[\s\S]*?<\/button>/);
  const scripts = rest.match(/<script\b[\s\S]*?<\/script>/g) || [];
  rest = rest.replace(/<script\b[\s\S]*?<\/script>/g, '');
  // Astro style ids and the data-home and data-contact link marks are not controls (treadmill-pace-converter pages).
  const unmarked = rest.replace(/\sdata-astro-cid-[a-z0-9]+/g, '').replace(/\sdata-(home|contact)(?=[\s>])/g, '');
  if (/<(button|select|input|textarea)\b|\sdata-[a-z-]+/.test(unmarked)) throw new Error('unknown control in header: ' + slug);
  // In-page links stay, in order, because check-site.py compares them with an older commit.
  const links = [...rest.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => ({ href: m[1], label: m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() }));
  const navLinks = links.filter(l => l.href.includes('#') && l.href !== '#');
  // Sub-page links must also exist outside the old header, or an internal link would be lost.
  const outside = html.replace(oldHeader, '');
  for (const l of links) {
    const prefix = '/' + slug + '/';
    if (!l.href.startsWith(prefix)) continue;
    const tail = l.href.slice(prefix.length);
    if (!tail || tail[0] === '#' || tail[0] === '?') continue;
    if (!outside.includes(`href="${l.href}"`)) throw new Error('sub-page link only in header: ' + l.href);
  }
  const crumbs = [{ label: 'Tools', href: '/tools/' }, isToolHome ? { label: name } : { label: name, href: '/' + slug + '/' }];
  const header = headerHtml({ crumbs, controls: region + cal + theme, current: '', navLinks }) + scripts.join('');
  // The new header sits where the old one was, so the skip link stays first.
  let out = html.slice(0, barStart) + '<!-- bm-topbar v1 --><!-- /bm-topbar -->' + after.replace(oldHeader, () => header);
  if (!policy) out = out.replace('</main>', () => '</main>' + trustHtml({ name, slug }));
  return { html: out, changed: true };
}

// Hub page: the top row sits inside <main>. Replace it with the same header.
export function hubTransform(html) {
  if (html.includes('<!-- bm-head v2 -->')) return { html, changed: false };
  if (html.includes('<!-- bm-head v1 -->')) return upgradeHead(html);
  const tops = html.match(/<div class="top">[\s\S]*?<\/div>/g) || [];
  if (tops.length !== 1) throw new Error('hub: top row count ' + tops.length);
  const button = tops[0].match(/<button\b[^>]*id="theme-toggle"[^>]*>[\s\S]*?<\/button>/);
  if (!button) throw new Error('hub: theme button not found');
  const body = html.match(/<body\b[^>]*>/);
  if (!body) throw new Error('hub: no body tag');
  const without = html.replace(tops[0], '');
  const at = without.indexOf(body[0]) + body[0].length;
  const header = headerHtml({ crumbs: [], controls: button[0], current: 'tools' });
  return { html: without.slice(0, at) + header + without.slice(at), changed: true };
}

const POPULAR = ['image-to-pdf', 'cake-pan-converter', 'rolling-offset-calculator', 'barbell-plate-calculator', 'banner-letter-maker', 'text-diff'];

const PAGE_CSS = '<style>'
  + 'html{color-scheme:light}html[data-theme="dark"]{color-scheme:dark}'
  + 'body{margin:0;background:#fff;color:#374151;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}'
  + 'html[data-theme="dark"] body{background:#0b0f17;color:#d1d5db}'
  + '.bm404{max-width:720px;margin:0 auto;padding:24px 16px 40px}'
  + '.bm404 h1{margin:0 0 8px;font-size:28px;line-height:1.2;color:#111827}'
  + '.bm404 h2{margin:32px 0 8px;font-size:20px;color:#111827}'
  + '.bm404 a{color:#111827;text-decoration:underline}'
  + '.bm404 a:focus-visible,.bm404 input:focus-visible{outline:2px solid #2563eb;outline-offset:2px}'
  + '.bm404 label{display:block;margin:20px 0 6px;font-weight:600;color:#111827}'
  + '.bm404 input{box-sizing:border-box;width:100%;min-height:48px;padding:8px 12px;font:inherit;font-size:16px;color:#111827;background:#fff;border:1px solid #374151;border-radius:8px}'
  + '.bm404 ul{margin:0;padding:0;list-style:none}'
  + '.bm404 li{border-bottom:1px solid #e5e7eb}'
  + '.bm404 li a{display:block;padding:10px 0;min-height:24px}'
  + '.bm404 li span{display:block;font-size:15px;color:#374151}'
  + '.bm404 .count{margin:8px 0 0;font-size:15px}'
  + '.bm404 .none{margin:12px 0}'
  + '.bm404 [hidden]{display:none}'
  + 'html[data-theme="dark"] .bm404 h1,html[data-theme="dark"] .bm404 h2,html[data-theme="dark"] .bm404 a,html[data-theme="dark"] .bm404 label{color:#e5e7eb}'
  + 'html[data-theme="dark"] .bm404 li{border-color:#1f2937}'
  + 'html[data-theme="dark"] .bm404 li span{color:#d1d5db}'
  + 'html[data-theme="dark"] .bm404 input{background:#0b0f17;color:#e5e7eb;border-color:#d1d5db}'
  + '#theme-toggle{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;color:#111827;background:#fff;border:1px solid #e5e7eb;border-radius:50%;cursor:pointer}'
  + '#theme-toggle .i-sun{display:none}html[data-theme="dark"] #theme-toggle{color:#e5e7eb;background:#0b0f17;border-color:#1f2937}'
  + 'html[data-theme="dark"] #theme-toggle .i-sun{display:block}html[data-theme="dark"] #theme-toggle .i-moon{display:none}'
  + '.bm404-foot{max-width:720px;margin:0 auto;padding:16px;border-top:1px solid #e5e7eb;font-size:15px}'
  + '.bm404-foot p{margin:0 0 8px}'
  + 'html[data-theme="dark"] .bm404-foot{border-color:#1f2937}'
  + '</style>';

const THEME_BUTTON = '<button type="button" id="theme-toggle" aria-label="Switch color theme" title="Switch color theme">'
  + '<svg class="i-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
  + '<svg class="i-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></button>';

const PAGE_JS = '<script>'
  + "document.getElementById('theme-toggle').addEventListener('click',function(){var t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('theme',t)}catch(e){}});"
  + "(function(){var q=document.getElementById('q404'),items=document.querySelectorAll('#all404 li'),count=document.getElementById('count404'),none=document.getElementById('none404'),pop=document.getElementById('pop404');"
  + "function run(){var v=q.value.trim().toLowerCase(),n=0;items.forEach(function(li){var show=!v||li.getAttribute('data-t').indexOf(v)>-1;li.hidden=!show;if(show)n++});"
  + "count.textContent=n+(n===1?' tool':' tools');none.hidden=n>0;pop.hidden=!!v}"
  + "q.addEventListener('input',run);run()})();"
  + '</script>';

export function page404(cards) {
  const byLine = new Map(cards.map(c => [c.slug, c]));
  const popular = POPULAR.filter(s => byLine.has(s)).map(s => `<li><a href="/${esc(s)}/">${esc(byLine.get(s).name)}</a></li>`).join('');
  const all = cards.map(c => `<li data-t="${esc((c.name + ' ' + c.line).toLowerCase())}"><a href="/${esc(c.slug)}/">${esc(c.name)}<span>${esc(c.line)}</span></a></li>`).join('');
  const head = '<!doctype html><html lang="en-US"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>Page not found | Bingemind</title><meta name="robots" content="noindex, follow">'
    + '<link rel="icon" href="/favicon_io/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="/favicon_io/favicon-32x32.png">'
    + "<script>try{var t=localStorage.getItem('theme')}catch(e){}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t</script>"
    + PAGE_CSS + '</head>';
  const body = '<body>' + headerHtml({ crumbs: [], controls: THEME_BUTTON, current: '' })
    + '<main class="bm404" id="main"><h1>We could not find that page</h1>'
    + '<p>The link may be old, or the address may have a typo. Search the tools below, or go to the <a href="/">home page</a>. You can also see <a href="/tools/">all tools</a>.</p>'
    + '<label for="q404">Find a tool</label><input id="q404" type="search" autocomplete="off">'
    + '<p class="count" id="count404" aria-live="polite">' + cards.length + ' tools</p>'
    + '<p class="none" id="none404" hidden>No tool matches that. <a href="/contact/?tool=missing-page">Tell us what you wanted.</a></p>'
    + '<div id="pop404"><h2>Popular tools</h2><ul>' + popular + '</ul></div>'
    + '<h2>All tools</h2><ul id="all404">' + all + '</ul>'
    + '<p>Looking for something we do not have yet? <a href="/contact/?tool=missing-page">Tell us what you wanted.</a></p></main>'
    + '<footer class="bm404-foot"><p>&copy; 2026 Bingemind</p></footer>' + PAGE_JS + '</body></html>\n';
  return head + body;
}

// Reads the hub cards: [{slug, name, line}], one per slug (featured and Popular now repeat).
export function hubCards(html) {
  const unescape = t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");
  const seen = new Map();
  for (const m of html.matchAll(/<a href="\/([a-z0-9-]+)\/"[^>]*>(?:(?!<\/a>)[\s\S])*?<strong>([^<]*)<\/strong><span class="line">([^<]*)<\/span>/g)) {
    if (!seen.has(m[1])) seen.set(m[1], { slug: m[1], name: unescape(m[2]), line: unescape(m[3]) });
  }
  return [...seen.values()];
}
