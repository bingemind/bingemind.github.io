from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote, urljoin
import re, subprocess, json, random, hashlib, xml.etree.ElementTree as ET
r=Path(__file__).resolve().parents[1]
SEO3_NOINDEX={'/shakespeare-translator/modern-english-to-shakespeare/'}
class Page(HTMLParser):
 def __init__(self,s):
  super().__init__();self.ids=set();self.refs=[];self.h1=0;self.feed(s)
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id' in a:self.ids.add(a['id'])
  if tag=='h1':self.h1+=1
  for attr in ['href','src']:
   if a.get(attr):self.refs.append(a[attr])
pages={p:Page(p.read_text()) for p in r.rglob('*.html')}
selected=[r/x for x in ['index.html','tools/index.html','about/index.html','contact/index.html','terms/index.html','services/index.html']]
tools=[p for p in pages if p.name=='index.html' and len(p.relative_to(r).parts)==2 and p.parent.name not in ['tools','about','contact','terms','services','privacy','abhishek-mishra']]
sample=random.Random(20261112).sample(sorted(tools),5);selected+=sample
bad=[];refs=0
for p in selected:
 base='https://bingemind.com/'+str(p.relative_to(r)).replace('index.html','')
 for ref in pages[p].refs:
  url=urlsplit(urljoin(base,ref))
  if url.scheme not in ['http','https'] or url.hostname!='bingemind.com':continue
  target=r/unquote(url.path).lstrip('/')
  if target.is_dir():target=target/'index.html'
  refs+=1
  if not target.exists():bad.append([str(p.relative_to(r)),ref,'missing file']);continue
  if url.fragment and url.fragment!='bm-consent' and target in pages and unquote(url.fragment) not in pages[target].ids:bad.append([str(p.relative_to(r)),ref,'missing fragment'])
assert not bad,bad
print('PASS internal links and assets:',refs,'references across',len(selected),'pages')
print('Random tool pages:',', '.join(str(p.relative_to(r)) for p in sample))
for p,page in pages.items():
 s=p.read_text();assert s.count('<!-- bm-site-links v1 -->')==1,p;assert s.count('src="/js/consent.js"')==1,p
 default=s.index("gtag('consent','default'")
 for field in ['analytics_storage','ad_storage','ad_user_data','ad_personalization']:assert field+":'denied'" in s[:default+230],p
 assert 'googletagmanager.com/gtag/js' not in s,p
 assert s.index('<!-- bm-consent-default v1 -->')<s.index('<script'),p
 footer=re.search(r'<footer\b.*?</footer>',s,re.S)[0]
 for link in ['/about/','/contact/','/privacy/','/terms/']:assert 'href="'+link+'"' in footer,p
 assert 'data-cookie-settings' in footer,p
print('PASS all',len(pages),'HTML pages: global defaults first, shared script once, four site links and Cookie settings')
for p in selected[:6]:assert pages[p].h1==1,p
for slug in ['about','contact','terms','services']:
 s=(r/slug/'index.html').read_text();assert 'href="https://bingemind.com/'+slug+'/"' in s
 assert 'noindex' not in s
ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
xml=ET.parse(r/'sitemap.xml');urls={n.find('s:loc',ns).text:n.find('s:lastmod',ns).text for n in xml.getroot()}
for slug in ['about','contact','terms','services']:assert urls['https://bingemind.com/'+slug+'/']=='2026-11-12'
index=ET.parse(r/'sitemap-index.xml');assert any(n.find('s:loc',ns).text=='https://bingemind.com/sitemap.xml' for n in index.getroot())
print('PASS new pages: one H1, indexable, canonical, root sitemap and index')
baseline='HEAD'
if subprocess.check_output(['git','log','-1','--format=%s'],cwd=r,text=True).strip()=='AdSense fixes: contact, about, terms, footer, consent, tools-first home':baseline='HEAD^'
# WAVE0 commits come after SEO-4, so they use the same baseline (the parent of the first SEO-4 commit).
if subprocess.check_output(['git','log','-1','--format=%s'],cwd=r,text=True).startswith(('SEO-4','WAVE0')):
 # Compare with the parent of the first SEO-4 commit, so SEO-4b and later fixes are checked against the same baseline.
 first=subprocess.check_output(['git','log','--format=%H','--grep=^SEO-4','--reverse'],cwd=r,text=True).split()[0]
 baseline=first+'^'
# SEO-4 rewrites text in the listed variant pages on purpose. Their main bodies are compared after removing the SEO-4 block and undoing the listed replacements.
# Commits whose subject starts with SEO-4 are compared with the parent of the first one.
seo4=json.loads((r/'scripts/seo-4.json').read_text()) if (r/'scripts/seo-4.json').is_file() else {}
seo4_files={u.strip('/')+'/index.html' for u in seo4}
adsfix=json.loads((r/'scripts/ads-fix.json').read_text()) if (r/'scripts/ads-fix.json').is_file() else {'privacy':[]}
adsfix_rules={}
for rule in adsfix['privacy']:
 for slug in rule['files']:adsfix_rules.setdefault(slug+'/privacy/index.html',[]).append(rule)
for rule in adsfix.get('pages',[]):adsfix_rules.setdefault(rule['file'],[]).append(rule)
adsfix_files=set(adsfix_rules)
def undo_adsfix(s,name):
 for rule in adsfix_rules[name]:s=s.replace(rule['to'],rule['from'])
 return re.sub(r'Last updated: [A-Z][a-z]+ \d{1,2}, 2026','Last updated: DATE',s)
oldfiles=subprocess.check_output(['git','ls-tree','-r','--name-only',baseline],cwd=r,text=True).splitlines()
checked=0; mains=0;new_scripts={}
loader=re.search(r'<script[^>]*adsbygoogle\.js[^>]*></script>',(r/'cake-pan-converter/index.html').read_text())[0]
def normalize_preserved(s,name):
 # Only the exact site loader in head and per-tool policy href values are exempt.
 s=re.sub(r'<head\b[^>]*>[\s\S]*?</head>',lambda m:m[0].replace(loader,''),s,flags=re.I)
 def policy_href(m):
  url=urlsplit(urljoin('https://bingemind.com/'+name,m[3]))
  parts=url.path.strip('/').split('/')
  if parts[-1:]==['index.html']:parts=parts[:-1]
  if url.scheme=='https' and url.netloc=='bingemind.com' and len(parts)==2 and parts[0]==Path(name).parts[0] and parts[1] in {'about','contact','privacy','terms'}:
   target='/'+parts[1]+'/'
   if url.query:target+='?'+url.query
   if url.fragment:target+='#'+url.fragment
   return m[1]+m[2]+target+m[2]
  return m[0]
 return re.sub(r'((?<![\w:-])href\s*=\s*)([\'"])(.*?)\2',policy_href,s,flags=re.I)
for name in oldfiles:
 if not name.endswith('.html'):continue
 old=subprocess.check_output(['git','show',baseline+':'+name],cwd=r,text=True);now=(r/name).read_text()
 old=normalize_preserved(old,name);now=normalize_preserved(now,name)
 ads=lambda s:re.findall(r'<script[^>]+src="https://pagead2\.googlesyndication\.com/[^>]*></script>',s,re.S)
 assert ads(old)==ads(now),('ads changed',name)
 checked+=1
 if len(Path(name).parts)>1 and Path(name).parts[0] not in ['tools','abhishek-mishra','privacy','about','contact','terms','services']:
  getmain=lambda s:re.search(r'<main\b.*?</main>',s,re.S)[0]
  if name in seo4_files:
   # Listed pages may differ from baseline only by the SEO-4 block and the replacements in scripts/seo-4.json.
   # Both sides get the same clean-up, so the check works when the baseline already holds SEO-4 (any later commit).
   e=seo4['/'+name[:-len('index.html')]]
   def undo4(s):
    s=re.sub(r'<!-- bm-seo4 v1 -->.*?<!-- /bm-seo4 -->','',s,flags=re.S)
    for before_text,after_text in e['replace']:
     s=s.replace(after_text,before_text) if after_text else s.replace(before_text,'')
    return s
   assert getmain(undo4(old))==getmain(undo4(now)),('tool content changed',name)
   mains+=1;continue
  if name in adsfix_files:
   # ADS-FIX replaces old cookie and ads sentences on per-tool privacy pages (and their date) and a few tool page lines.
   assert getmain(undo_adsfix(old,name))==getmain(undo_adsfix(now,name)),('tool content changed',name);mains+=1;continue
  assert getmain(old)==getmain(now),('tool content changed',name);mains+=1
for p in pages:
 for typ,code in re.findall(r'<script([^>]*)>(.*?)</script>',p.read_text(),re.S):
  if 'ld+json' in typ:
   json.loads(code)
print('PASS preservation:',checked,'existing AdSense loader states,',mains,'tool main bodies; all JSON-LD parses')
# Byte-for-byte tree equality after a repeat run, including untracked new pages.
def digest():return {str(p.relative_to(r)):hashlib.sha256(p.read_bytes()).hexdigest() for p in r.rglob('*') if p.is_file() and '.git' not in p.parts}
a=digest();output=subprocess.check_output(['node','scripts/site-footer.mjs'],cwd=r,text=True).strip();assert a==digest()
print('PASS idempotence: complete working tree unchanged;',output)
# SEO post-processing applies only to tool folders, including every nested HTML page.
root_only={'about','contact','privacy','terms','services','tools','abhishek-mishra','js','img','fonts','favicon_io','_astro','scripts','node_modules'}
policy_names={'about','contact','privacy','terms'}
tool_dirs=[p for p in r.iterdir() if p.is_dir() and not p.name.startswith('.') and p.name not in root_only and (p/'index.html').is_file()]
policy_count=0;tool_page_count=0
for tool in tool_dirs:
 for name in policy_names:
  p=tool/name/'index.html'
  if not p.is_file():continue
  s=p.read_text();tags=re.findall(r'<meta\b(?=[^>]*\sname\s*=\s*([\'"])robots\1)[^>]*>',s,re.I)
  assert len(tags)==1,('robots tag count',p)
  tag=re.search(r'<meta\b(?=[^>]*\sname\s*=\s*([\'"])robots\1)[^>]*>',s,re.I)[0]
  assert 'content="noindex, follow"' in tag,('policy is not noindex, follow',p)
  policy_count+=1
 sitemap=tool/'sitemap-0.xml'
 if sitemap.is_file():
  for loc in ET.parse(sitemap).getroot().iter():
   if loc.tag.rsplit('}',1)[-1]!='loc':continue
   url=urlsplit(loc.text or '');parts=url.path.strip('/').split('/')
   assert not (url.hostname=='bingemind.com' and len(parts)==2 and parts[0] in {p.name for p in tool_dirs} and parts[1] in policy_names),('policy in sitemap',sitemap,loc.text)
 for p in tool.rglob('*.html'):
  s=p.read_text();marker='<!-- bm-topbar v1 -->';body=re.search(r'<body\b[^>]*>',s,re.I)
  assert s.count(marker)==1,('top menu count',p)
  assert body and s.index(marker)>=body.end(),('top menu is not after body tag',p)
  tool_page_count+=1
for p in pages:
 parts=p.relative_to(r).parts
 if len(parts)==1 or parts[0] in root_only or parts[0].startswith('.'):
  assert 'bm-topbar' not in p.read_text(),('top menu on root page',p)
for name in policy_names:assert 'noindex' not in (r/name/'index.html').read_text(),('root policy is noindex',name)
a=digest();output=subprocess.check_output(['node','scripts/site-seo.mjs'],cwd=r,text=True).strip();assert a==digest()
assert output==f'site-seo: scanned {tool_page_count} HTML, noindex set on 0 policy pages, 0 sitemap URLs removed, top menu added to 0 pages.',output
print(f'PASS seo: {policy_count} per-tool policy pages are noindex and out of sitemaps; top menu once on {tool_page_count} tool pages; root pages untouched')
# SEO-2 limits noindex to the listed variants and snippet changes to the head.
seo2=json.loads((r/'scripts/seo-2.json').read_text())
listed={r/(url.lstrip('/')+'index.html') for url in seo2['noindex']}
listed_urls={'https://bingemind.com'+url.rstrip('/') for url in seo2['noindex']}
for p in listed:
 s=p.read_text();tags=list(re.finditer(r'<meta\b(?=[^>]*\sname\s*=\s*([\'"])robots\1)[^>]*>',s,re.I))
 assert len(tags)==1,('seo-2 robots tag count',p)
 assert 'content="noindex, follow"' in tags[0][0],('seo-2 variant is not noindex, follow',p)
for tool in tool_dirs:
 sitemap=tool/'sitemap-0.xml'
 if sitemap.is_file():
  for loc in ET.parse(sitemap).getroot().iter():
   if loc.tag.rsplit('}',1)[-1]=='loc':assert (loc.text or '').rstrip('/') not in listed_urls,('seo-2 variant in sitemap',sitemap,loc.text)
 for p in tool.rglob('index.html'):
  parts=p.relative_to(tool).parts
  if len(parts)>1 and parts[0] not in policy_names and p not in listed and '/'+str(p.parent.relative_to(r))+'/' not in SEO3_NOINDEX:
   assert 'noindex' not in p.read_text(),('seo-2 unlisted variant is noindex',p)
for snippet in seo2['snippets']:
 p=r/snippet['file'];s=p.read_text();head=re.search(r'<head\b[^>]*>[\s\S]*?</head\s*>',s,re.I)
 assert head,('seo-2 missing head',p)
 for old,new in [(snippet['oldTitle'],snippet['newTitle']),(snippet['oldDescription'],snippet['newDescription'])]:
  if old is None and new is None:continue
  assert new in head[0] and old not in head[0],('seo-2 snippet mismatch',p,old)
 assert 'noindex' not in s,('seo-2 main tool is noindex',p)
print(f"PASS seo-2: {len(listed)} listed variant pages are noindex and out of sitemaps; {len(seo2['snippets'])} snippets updated")
# SEO-3: AdSense coverage, copy-page exclusion, shared policies and footer brand.
from html import unescape
seo3_errors=[]
for copy_path in SEO3_NOINDEX:
 copy_page=r/(copy_path.lstrip('/')+'index.html')
 copy_html=copy_page.read_text()
 if not re.search(r'<meta\b(?=[^>]*\bname=[\'"]robots[\'"])(?=[^>]*\bcontent=[\'"]noindex, follow[\'"])[^>]*>',copy_html,re.I):
  seo3_errors.append('Shakespeare copy page is not noindex, follow')
for sitemap in r.rglob('*.xml'):
 if not sitemap.name.startswith('sitemap'):continue
 for loc in ET.parse(sitemap).getroot().iter():
  if loc.tag.rsplit('}',1)[-1]!='loc':continue
  url=urlsplit(loc.text or '')
  if url.path.rstrip('/')+'/' in SEO3_NOINDEX:seo3_errors.append(f'Shakespeare copy in {sitemap.relative_to(r)}')
  if sitemap.name not in {'sitemap.xml','sitemap-0.xml'}:continue
  target=r/unquote(url.path).lstrip('/')
  if target.is_dir():target=target/'index.html'
  if target.name=='index.html' and 'standard-galactic-alphabet-translator' not in target.parts and (not target.is_file() or 'adsbygoogle.js' not in target.read_text()):
   seo3_errors.append(f'Missing sitemap AdSense loader: {url.path}')
tool_names={tool.name for tool in tool_dirs}
for tool in tool_dirs:
 for p in tool.rglob('*.html'):
  s=p.read_text()
  for href in [h for tag in re.findall(r'<a\b[^>]*>',s,re.I) for h in re.findall(r'\bhref\s*=\s*[\'"]([^\'"]*)[\'"]',tag,re.I) if not h.startswith('#')]:
   url=urlsplit(urljoin('https://bingemind.com/'+str(p.relative_to(r)),unescape(href)))
   parts=url.path.strip('/').split('/')
   if parts[-1:] == ['index.html']:parts=parts[:-1]
   if url.hostname=='bingemind.com' and len(parts)==2 and parts[0] in tool_names and parts[1] in policy_names:
    seo3_errors.append(f'Per-tool policy link: {p.relative_to(r)}: {href}')
  for footer in re.findall(r'<footer\b[^>]*>[\s\S]*?</footer>',s,re.I):
   visible=' '.join(unescape(re.sub(r'<[^>]*>','',footer)).split())
   if any(not re.match(r'2026 Bingemind\b',part.lstrip()) for part in visible.split('©')[1:]):seo3_errors.append(f'Footer brand: {p.relative_to(r)}')
home=(r/'index.html').read_text()
if not re.search(r'<h2\b[^>]*>Why Bingemind</h2>',home) or 'href="/contact/"' not in home:
 seo3_errors.append('Home heading or contact link missing')
assert not seo3_errors,seo3_errors
print('PASS seo-3: sitemap AdSense loaders, Shakespeare noindex, root policy links, Bingemind copyrights and home text')
# SEO-3c: canonical links and in-page "#" links stay as at 9c89630.
seo3c=[]
canon_re=re.compile(r'<link\b[^>]*\brel=["\']canonical["\'][^>]*>',re.I)
for p in r.rglob('*.html'):
  if '.git' in p.parts or 'node_modules' in p.parts:continue
  rel=str(p.relative_to(r))
  old=subprocess.run(['git','show','9c89630:'+rel],cwd=r,capture_output=True,text=True)
  if old.returncode:continue
  new=p.read_text()
  if canon_re.findall(old.stdout)!=canon_re.findall(new):seo3c.append(f'Canonical changed: {rel}')
  old_links=re.findall(r'<a\b[^>]*\bhref=["\'](#[^"\']*)',old.stdout,re.I)
  new_links=[h for h in re.findall(r'<a\b[^>]*\bhref=["\']([^"\']*)',new,re.I) if h.startswith('#')]
  # Hub only (owner, 5 Dec): new group chips may be added; every old link must stay, in the same order.
  if rel=='tools/index.html':
    it=iter(new_links)
    if not all(h in it for h in old_links):seo3c.append(f'In-page link changed: {rel}')
  elif old_links!=new_links:seo3c.append(f'In-page link changed: {rel}')
assert not seo3c,seo3c[:10]
print('PASS seo-3c: canonical links and in-page # links match 9c89630')
# SEO-4: unique worked text on templated variant pages. Same title, canonical, schema type, ads loader and one H1.
seo4_errors=[]
for url,entry in seo4.items():
 rel=url.strip('/')+'/index.html';now=(r/rel).read_text()
 if now.count('<!-- bm-seo4 v1 -->')!=1 or now.count('<!-- /bm-seo4 -->')!=1:seo4_errors.append(f'SEO-4 block count: {rel}');continue
 block=now[now.index('<!-- bm-seo4 v1 -->'):now.index('<!-- /bm-seo4 -->')]
 text=re.sub(r'<[^>]+>',' ',block);n=len(re.findall(r"[A-Za-z0-9']+",text))
 if not 100<=n<=260:seo4_errors.append(f'SEO-4 word count {n}: {rel}')
 if re.search(r'[\u2013\u2014]',text) or re.search(r"\b(don't|doesn't|isn't|it's|can't|won't|you're|that's)\b",text,re.I):seo4_errors.append(f'SEO-4 dash or contraction: {rel}')
 if now.count('<h1')!=1:seo4_errors.append(f'SEO-4 H1 count: {rel}')
 if 'adsbygoogle.js' not in now and not rel.startswith('standard-galactic-alphabet-translator/'):seo4_errors.append(f'SEO-4 ads loader missing: {rel}')
 old=subprocess.check_output(['git','show',baseline+':'+rel],cwd=r,text=True)
 for pat in [r'<title>.*?</title>',r'<link\b[^>]*rel="canonical"[^>]*>',r'<meta\b[^>]*name="description"[^>]*>',r'<meta\b[^>]*name="robots"[^>]*>']:
  if re.findall(pat,old,re.S)!=re.findall(pat,now,re.S):seo4_errors.append(f'SEO-4 head changed ({pat[:12]}): {rel}')
 for typ,code in re.findall(r'<script([^>]*)>(.*?)</script>',now,re.S):
  if 'ld+json' in typ:
   ld=json.loads(code)
   if ld.get('@type')=='FAQPage':
    for q in ld['mainEntity']:
     if q['acceptedAnswer']['text'] not in unescape(now).replace('</p>','').replace('<p>',''):seo4_errors.append(f'SEO-4 FAQ schema differs from page text: {rel}')
 for _,to in entry['replace']:
  if to not in now:seo4_errors.append(f'SEO-4 rewrite missing: {rel}')
assert not seo4_errors,seo4_errors[:10]
a=digest();subprocess.check_output(['node','scripts/site-seo-4.mjs'],cwd=r,text=True);assert a==digest()
print(f'PASS seo-4: {len(seo4)} variant pages have one unique block, same head, schema in step with the text; repeat run changes nothing')
print('All static checks passed. HTTP/browser/layout not tested by this script.')
