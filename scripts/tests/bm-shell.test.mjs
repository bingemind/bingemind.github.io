import test from 'node:test';
import assert from 'node:assert/strict';
import { headerHtml, hubTransform, isPolicyOr404, page404, transformToolPage, trustHtml } from '../bm-shell.mjs';

const BAR = '<!-- bm-topbar v1 --><style>.x{}</style><div class="bm-topbar"><nav><a href="/">Bingemind</a></nav></div><!-- /bm-topbar -->';
const THEME = '<button type="button" id="theme-toggle" aria-label="Switch color theme"><svg></svg></button>';
const THEME_SCRIPT = '<script type="module">document.getElementById(`theme-toggle`)?.addEventListener(`click`,()=>{});</script>';
const MAIN = '<main id="main"><h1>Tool</h1><p>Body text.</p></main>';
const FOOT = '<footer><p>Footer</p></footer>';
const opts = { slug: 'image-to-pdf', name: 'Image to PDF converter', isToolHome: true };

function astroPage() {
  const header = '<header class="sticky"><div><a href="/image-to-pdf/">Image to PDF</a><a href="https://bingemind.com/tools/">More free tools</a><nav><a href="/about/">About</a><a href="/contact/">Contact</a></nav>' + THEME + THEME_SCRIPT + '</div></header>';
  return '<html><body>' + BAR + '<a href="#main">Skip</a>' + header + MAIN + FOOT + '</body></html>';
}
const count = (s, t) => s.split(t).length - 1;

test('astro header: toggle moved, old header gone', () => {
  const { html, changed } = transformToolPage(astroPage(), opts);
  assert.equal(changed, true);
  assert.equal(count(html, '<header'), 1);
  assert.ok(html.includes('<header class="bm-head">'));
  assert.ok(html.indexOf('href="#main"') < html.indexOf('<header class="bm-head">'));
  assert.ok(/<div class="bm-ctl"><button[^>]*id="theme-toggle"/.test(html));
  assert.ok(html.includes('<!-- bm-topbar v1 --><!-- /bm-topbar -->'));
  assert.ok(!html.includes('class="sticky"'));
});

test('calculator header: toggle and region picker moved', () => {
  const header = '<header class="site-head"><div class="wrap"><a class="brand" href="https://bingemind.com/">Bingemind</a><nav class="head-nav"><span data-region-picker></span><button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme"><svg></svg></button></nav></div></header>';
  const page = '<body>' + BAR + '<a href="#calc">Skip</a>' + header + MAIN + FOOT + '</body>';
  const { html } = transformToolPage(page, { slug: 'time-card-calculator', name: 'Time card calculator', isToolHome: true });
  const ctl = html.slice(html.indexOf('<div class="bm-ctl">'));
  assert.ok(ctl.includes('data-theme-toggle'));
  assert.ok(ctl.includes('<span data-region-picker></span>'));
});

test('ruler header: cal button moved', () => {
  const cal = '<div class="hcal"> <span class="chip" data-cal-chip><span data-cal-chip-text>Estimate</span></span> <button type="button" class="btn" data-cal-open>Calibrate</button> </div>';
  const header = '<header><a href="/online-ruler/">Ruler</a>' + cal + THEME + '</header>';
  const page = '<body>' + BAR + header + MAIN + FOOT + '</body>';
  const { html } = transformToolPage(page, { slug: 'online-ruler', name: 'Online ruler', isToolHome: true });
  const ctl = html.slice(html.indexOf('<div class="bm-ctl">'));
  assert.ok(ctl.includes('data-cal-open'));
  assert.ok(ctl.includes('data-cal-chip-text'));
});

test('header script moved, not dropped', () => {
  const page = astroPage();
  const { html } = transformToolPage(page, opts);
  assert.equal(count(html, '<script'), count(page, '<script'));
  assert.ok(html.includes('<!-- /bm-head -->' + THEME_SCRIPT));
});

test('unknown control throws', () => {
  const page = '<body>' + BAR + '<header><a href="/image-to-pdf/">x</a><select><option>a</option></select></header>' + MAIN + FOOT + '</body>';
  assert.throws(() => transformToolPage(page, opts), /image-to-pdf/);
});

test('sub-page link only in header throws', () => {
  const page = '<body>' + BAR + '<header><a href="/online-ruler/cm/">cm</a>' + THEME + '</header>' + MAIN + FOOT + '</body>';
  assert.throws(() => transformToolPage(page, { slug: 'online-ruler', name: 'Ruler', isToolHome: true }), /sub-page link only in header/);
  const ok = '<body>' + BAR + '<header><a href="/online-ruler/cm/">cm</a>' + THEME + '</header><main><a href="/online-ruler/cm/">cm</a></main>' + FOOT + '</body>';
  assert.doesNotThrow(() => transformToolPage(ok, { slug: 'online-ruler', name: 'Ruler', isToolHome: true }));
});

test('repeat run changes nothing', () => {
  const first = transformToolPage(astroPage(), opts);
  const second = transformToolPage(first.html, opts);
  assert.equal(second.changed, false);
  assert.equal(second.html, first.html);
});

test('policy page gets no trust block', () => {
  assert.equal(isPolicyOr404('image-to-pdf/about/index.html'), true);
  assert.equal(isPolicyOr404('image-to-pdf/404.html'), true);
  assert.equal(isPolicyOr404('image-to-pdf/index.html'), false);
  assert.equal(isPolicyOr404('cake-pan-converter/9x13-to-half-sheet-pan/index.html'), false);
  const { html } = transformToolPage(astroPage(), { ...opts, policy: true });
  assert.ok(html.includes('<header class="bm-head">'));
  assert.ok(!html.includes('bm-trust v1'));
});

test('variant crumb links the tool home', () => {
  const variant = transformToolPage(astroPage(), { ...opts, isToolHome: false }).html;
  assert.ok(variant.includes('<a href="/image-to-pdf/">Image to PDF converter</a>'));
  assert.ok(!variant.includes('aria-current="page">Image to PDF converter'));
  const home = transformToolPage(astroPage(), opts).html;
  assert.ok(home.includes('<span aria-current="page">Image to PDF converter</span>'));
});

test('trust block outside main', () => {
  const { html } = transformToolPage(astroPage(), opts);
  assert.ok(html.includes('</main><!-- bm-trust v1 -->'));
  assert.equal(html.match(/<main[\s\S]*?<\/main>/)[0], MAIN);
  assert.ok(html.includes('href="/contact/?tool=image-to-pdf"'));
  assert.ok(html.includes('Runs in your browser. Nothing you enter or add is uploaded. No sign-up.'));
});

test('labels are escaped', () => {
  const t = trustHtml({ name: 'A & B <tool>', slug: 'a-b' });
  assert.ok(t.includes('A &amp; B &lt;tool&gt;'));
  const h = headerHtml({ crumbs: [{ label: 'X & <Y>' }], controls: '', current: '' });
  assert.ok(h.includes('X &amp; &lt;Y&gt;'));
});

test('in-page links kept', () => {
  const header = '<header><a href="#how">How it works</a><a href="#faq">FAQ</a>' + THEME + '</header>';
  const page = '<body>' + BAR + '<a href="#calc">Skip</a>' + header + MAIN + FOOT + '</body>';
  const { html } = transformToolPage(page, { slug: 'overtime-calculator', name: 'Overtime calculator', isToolHome: true });
  const nav = html.match(/<nav class="bm-nav"[\s\S]*?<\/nav>/)[0];
  assert.ok(nav.indexOf('href="#how"') > -1 && nav.indexOf('href="#how"') < nav.indexOf('href="#faq"'));
  const hrefs = [...html.matchAll(/<a\b[^>]*href="(#[^"]*)"/g)].map(m => m[1]);
  assert.deepEqual(hrefs, ['#calc', '#how', '#faq']);
});

test('no topbar text on root pages', () => {
  assert.ok(!headerHtml({ crumbs: [], controls: '', current: 'tools' }).includes('bm-topbar'));
  assert.ok(!page404([{ slug: 'a', name: 'A', line: 'Line.' }]).includes('bm-topbar'));
});

test('hub transform', () => {
  const hub = '<html><body><main><div class="top"><a href="/">&larr; Bingemind</a><nav><a href="/contact/">Contact</a></nav>' + THEME + '</div><h1>Tools</h1></main></body></html>';
  const { html, changed } = hubTransform(hub);
  assert.equal(changed, true);
  assert.ok(!html.includes('class="top"'));
  assert.ok(html.indexOf('<body><!-- bm-head v2 -->') > -1);
  assert.ok(/<div class="bm-ctl"><button[^>]*id="theme-toggle"/.test(html));
  assert.ok(html.includes('<a href="/tools/" aria-current="page">All tools</a>'));
  assert.equal(hubTransform(html).changed, false);
});

test('404 page', () => {
  const cards = ['image-to-pdf', 'cake-pan-converter', 'rolling-offset-calculator', 'barbell-plate-calculator', 'banner-letter-maker', 'text-diff', 'other-tool']
    .map(s => ({ slug: s, name: 'Name ' + s, line: 'A line.' }));
  const html = page404(cards);
  assert.ok(html.includes('noindex'));
  assert.ok(!html.includes('adsbygoogle'));
  const refs = [...html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map(m => m[1]);
  for (const r of refs) assert.ok(r.startsWith('/') || r.startsWith('#') || r.startsWith('mailto:'), 'not absolute: ' + r);
  const popular = html.slice(html.indexOf('Popular tools'), html.indexOf('All tools</h2>'));
  assert.equal(count(popular, '<li>'), 6);
  assert.ok(html.includes("addEventListener('input'"));
  assert.ok(html.includes('<footer class="bm404-foot">'));
  assert.ok(!/position:\s*(fixed|sticky)/.test(html));
});

test('v1 page is upgraded to v2: new style, theme button last', () => {
  const v1 = '<body><!-- bm-head v1 --><style>.old{}</style><header class="bm-head"><div class="bm-head-in"><div class="bm-ctl">' + THEME + '<div class="hcal">x</div></div></div></header><!-- /bm-head --></body>';
  const { html, changed } = transformToolPage(v1, opts);
  assert.equal(changed, true);
  assert.ok(html.includes('<!-- bm-head v2 -->') && !html.includes('.old{}') && html.includes('min-width:1100px'));
  assert.ok(html.indexOf('class="hcal"') < html.indexOf('id="theme-toggle"'));
  assert.equal(transformToolPage(html, opts).changed, false);
});
