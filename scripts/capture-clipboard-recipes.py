from pathlib import Path
import asyncio,json,os,runpy,sys,urllib.request
from playwright.async_api import async_playwright
home=Path(os.environ.get('CHEF_CLIPBOARD_AUDIT_DIR','/tmp/plan-plate-clipboard-audit'))
home.mkdir(parents=True,exist_ok=True)
ns=runpy.run_path(str(Path(__file__).with_name('acquire-chef-corpus.py')))
PAGES={
'goodfood-pie': 'https://www.bbcgoodfood.com/recipes/chicken-leek-mushroom-pie',
'waitrose-pasta': 'https://www.waitrose.com/ecom/recipe/wild-garlic-pesto-fennel-sausage-pasta',
'kingarthur-lemon': 'https://www.kingarthurbaking.com/recipes/lemon-squares-recipe',
'woks-pancakes': 'https://thewoksoflife.com/scallion-pancakes/',
'budget-pesto': 'https://www.budgetbytes.com/one-pot-creamy-pesto-chicken-pasta/',
'recipetin-schnitzel':'https://www.recipetineats.com/schnitzel/',
'justonecookbook-japchae':'https://www.justonecookbook.com/japchae/',
'simply-gratin':'https://www.simplyrecipes.com/recipes/dads_potato_gratin/',
'ottolenghi-eggs':'https://ottolenghi.co.uk/pages/recipes/braised-eggs-with-leek-and-zaatar',
'minimalist-chili':'https://minimalistbaker.com/1-pot-red-lentil-chili/',
'tesco-tatin':'https://realfood.tesco.com/step-by-step/how-to-make-sticky-toffee-tarte-tatin.html',
'goodfood-traybake':'https://www.bbcgoodfood.com/recipes/chicken-and-chorizo-traybake',
}
def fetch(job):
 id,url=job
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36','Accept':'text/html'}),timeout=17) as r:
   data=r.read()
   return id,r.url,data,None
 except Exception as e:return id,url,None,str(e)
async def capture(page,mode):
 ok=await page.evaluate(r"""(mode) => {
  const selection=window.getSelection(); selection.removeAllRanges();
  if (mode === 'whole') return true;
  const p=Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,[role=heading]')).filter(e => e.getBoundingClientRect().height>0);
  const h=p.find(e => /^(ingredients|what you.ll need|you will need)\s*:?$/i.test(e.innerText.trim()));
  const m=h && p.find(e=>Boolean(h.compareDocumentPosition(e) & 4) && /^(instructions|method|directions|steps|preparation|cooking instructions)\s*:?$/i.test(e.innerText.trim()));
  if (!h||!m) return false;
  const r=document.createRange();
  if(mode==='ingredients') {
   const title=p.filter(e => e.tagName === 'H1' && Boolean(e.compareDocumentPosition(h)&4)).at(-1);
   r.setStartBefore(title || h); r.setEndBefore(m);
  } else {
   r.setStartBefore(m);r.setEnd(document.body,document.body.childNodes.length);
  }
  selection.addRange(r);return true;
 }""",mode)
 if not ok:return None
 await page.evaluate("navigator.clipboard.writeText('')")
 if mode=='whole': await page.keyboard.press('Control+a')
 await page.keyboard.press('Control+c')
 await page.wait_for_timeout(80)
 return await page.evaluate(r"""async() => {
  const t=await navigator.clipboard.readText();
  let html='', types=[];
  try{for (const x of (await navigator.clipboard.read())) {
    types.push(...x.types);
    if (x.types.includes('text/html')) html=await (await x.getType('text/html')).text();
  }} catch {}
  return {text:t,html,types,images:(html.match(/<img\b/gi)||[]).length,
    gaps:(t.match(/\n\s*\n/g)||[]).length,
    adMarkers:(t.match(/^\s*(?:advertisements?|ad|sponsored content|ad break)\s*$/gim)||[]).length};
 }""")
async def go(browser,id,url,data,error):
 if error:
  print(id,error,flush=True);return None
 try: ref=ns['extract'](data,url,id)
 except Exception as e: print(id,'no usable reference card:',str(e),flush=True);return None
 ctx=await browser.new_context(viewport={'width':1000,'height':800},permissions=['clipboard-read','clipboard-write'])
 try:
  # Replay publisher HTML with its embedded styling. Disable script and external
  # assets; report exactly what was (and wasn't) on the real browser clipboard.
  await ctx.route('**/*',lambda r: r.fulfill(status=200,content_type='text/html; charset=utf-8',body=data) if r.request.url==url and r.request.is_navigation_request() else r.abort())
  page=await ctx.new_page()
  await page.goto(url,wait_until='domcontentloaded',timeout=15000)
  await page.locator('body').click(position={'x':5,'y':5},force=True)
  await page.evaluate("document.activeElement?.blur()")
  ref['clips']={}
  for mode in ['whole','ingredients','method']:
   try: val=await capture(page,mode)
   except Exception as e: print(id,mode,'clipboard error',str(e)[:130],flush=True);continue
   if val and val['text'].strip():ref['clips'][mode]=val
  print(id,repr(ref['original_yield']),len(ref['ingredients']),len(ref['method']),{k:(len(v['text']),v['images'],v['gaps'],v['adMarkers']) for k,v in ref['clips'].items()},flush=True)
  return ref if 'whole' in ref['clips'] else None
 finally:await ctx.close()
async def main():
 pages=PAGES
 if len(sys.argv)>1:
  pages=dict(line.split('\t',1) for line in Path(sys.argv[1]).read_text().splitlines() if line.strip() and not line.startswith('#'))
 jobs=await asyncio.gather(*(asyncio.to_thread(fetch,i) for i in pages.items()))
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
  output=[]
  for job in jobs:
   try:
    val=await go(b,*job)
    if val:output.append(val)
   except Exception as e: print(job[0],str(e)[:150],flush=True)
  (home/'captured.json').write_text(json.dumps(output,ensure_ascii=False))
asyncio.run(main())
