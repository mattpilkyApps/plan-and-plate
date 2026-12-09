from pathlib import Path
import asyncio,json,os,re,unicodedata
from playwright.async_api import async_playwright,expect
home=Path(os.environ.get('CHEF_CLIPBOARD_AUDIT_DIR','/tmp/plan-plate-clipboard-audit'))
data=json.loads((home/'captured.json').read_text())
URL=os.environ.get('CHEF_PREVIEW_URL','http://127.0.0.1:4267').rstrip('/')
def key(s):
 for f,a in {'½':'1/2','¼':'1/4','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'}.items():
  s=s.replace(f,' '+a)
 s=unicodedata.normalize('NFKD',s.casefold())
 s=''.join(c for c in s if not unicodedata.combining(c))
 s=s.replace('’',"'").replace("'",'').replace('†','').replace('‡','').replace('⁄','/')
 s=re.sub(r'(?<=\d)\s*[–—-]\s*(?=\d)',' to ',s)
 s=re.sub(r'(?<=\d)(?=[a-z])|(?<=[a-z])(?=\d)',' ',s)
 return ' '.join(re.findall(r'\w+',s))
def normalized_yield(r):
 raw=r['original_yield']
 # Many WPRM cards print only the selected numeric servings; do not
 # reinterpret a range or a yield in loaves, bars, cookies or pieces.
 return 'non-serving' if not re.search(r'\b(?:servings?|portions?|people)\b',raw,re.I) and re.search(r'\b(?:dozen|loaves|cakes|bars|squares|pancakes|muffins|rolls|cookies|pieces)\b|\d\s*(?:to|[–—-])\s*\d',raw,re.I) else (str(r['servings']) if r['servings'] else '')
def facts(text):
 return [re.sub(r'\s+','',x.lower().replace('–','-').replace('–','-')) for x in re.findall(r'\d+(?:\s*[-–]\s*\d+)?\s*(?:°\s*[CF]|[CF]\b|(?:mins?|minutes?|hours?|hrs?|secs?|seconds?)\b)',text,re.I)]
def compare(row,ing,method,notes):
 have=key(method+' '+notes)
 ingr=key(ing)
 m=[i+1 for i,line in enumerate(row['method']) if len(key(line).split())>=7 and key(line) not in have]
 # For divided lines, accept a source-ordered match across consecutive
 # line breaks (amount/name/prep from separate visible rows).
 i=[i+1 for i,line in enumerate(row['ingredients']) if not key(line) in ingr and re.search(r'^[▢☐\s]*(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞])',line)]
 sf=facts(' '.join(row['method']))
 method_facts=facts(method+' '+notes)
 notiming=[v for v in dict.fromkeys(sf) if v not in method_facts]
 return {'missing_source_action_rows':m,'missing_measured_ingredient_rows':i,'missing_timing_or_temp_facts':notiming}
async def paste(page,box,clip,lock):
 async with lock:
  await page.evaluate("""async ({text,html}) => {
    if(!html) return navigator.clipboard.writeText(text);
    return navigator.clipboard.write([new ClipboardItem({
      'text/plain':new Blob([text],{type:'text/plain'}),
      'text/html':new Blob([html],{type:'text/html'}),
    })]);
  }""",clip)
  await box.focus()
  await box.press('Control+End')
  await box.press('Control+V')
async def execute(b,r,kind,lock):
 c=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,permissions=['clipboard-read','clipboard-write'])
 page=await c.new_page()
 page.set_default_timeout(7000)
 order={'full':['whole'],'ing-then-method':['ingredients','method'],'method-then-ing':['method','ingredients'],'repeat-method':['ingredients','method','method'],'two-fills':['ingredients','method']}[kind]
 chunks=[r['clips'][x] for x in order]
 whole=r['clips']['whole']['text']
 yield_match=re.search(r'(?im)^\s*(?:serves?|servings|yield)\s*:?\s*(\d+\s*(?:to|[–—-])\s*\d+)(?:\s+as [^\n]+)?\s*$',whole)
 batch=re.search(r'(?im)^\s*(?:makes\s+\d+(?:\s+\S+)?|servings\s*:\s*\n\s*\d+\s*\n\s*(?:pieces|balls|slices|loaves))\s*$',whole)
 out={'id':r['id'],'url':r['url'],'kind':kind,'original_yield':r['original_yield'],'expected_yield':'non-serving' if yield_match or batch else normalized_yield(r), 'visible_yield_range':yield_match[1] if yield_match else None,'expected_title':r['title'],
      'input_chars':[len(c['text']) for c in chunks],'input_images':[c['images'] for c in chunks],'input_ad_markers':[c['adMarkers'] for c in chunks]}
 local={}
 try:
  await page.goto(URL+'/recipes/add')
  open_paste=page.get_by_role('button',name='Paste Recipe',exact=True)
  box=page.get_by_role('textbox',name='Pasted recipe text')
  fill=page.get_by_role('button',name='Fill form',exact=True)
  await open_paste.click()
  for idx,clip in enumerate(chunks):
   await paste(page,box,clip,lock)
   if kind=='two-fills' and idx==0:
    await fill.click()
    if await box.is_visible():
     out['rejected_at']='first fragment'
     out['error']=await page.get_by_role('dialog').get_by_role('alert').all_inner_texts()
     return out
    # To reproduce a separate second paste, replace the copied input in the sheet.
    await open_paste.click()
    await box.fill('')
  out['sheet_summary']=await page.get_by_role('dialog').get_by_role('status').all_inner_texts()
  await fill.click()
  if await box.is_visible():
   out['rejected_at']='combined paste'
   return out
  name=await page.locator('[name=name]').input_value()
  yield_=await page.locator('[name=servings]').input_value()
  ing=await page.locator('textarea[name=ingredients]').input_value()
  method=await page.locator('textarea[name=method]').input_value()
  notes=await page.locator('textarea[name=notes]').input_value()
  local.update(ingredients=ing,method=method,notes=notes)
  out.update(title=name,yield_actual=yield_,title_ok=key(name)==key(r['title']),yield_ok=(not yield_ if out['expected_yield']=='non-serving' else yield_==out['expected_yield'] if out['expected_yield'] else False), ingredient_count=len(ing.splitlines()),method_count=len(method.split('\n\n')) if method else 0)
  out.update(compare(r,ing,method,notes))
  out['review_banner']=(await page.get_by_role('status').filter(has_text=re.compile('Recipe (?:text imported|details filled)')).all_inner_texts())[:1]
  if not name or not yield_ or not ing or not method:return out
  if r['id']=='recipetin-schnitzel':
   select=page.locator('#ingredient-choices select')
   out['choice_required']=await select.count()==1
   if out['choice_required']:
    await page.get_by_role('button',name='Save Recipe',exact=True).click()
    await expect(page.get_by_role('alert')).to_contain_text('Choose one ingredient')
    await select.select_option(index=2)
    out['choice_saved']='chicken'
  if await page.locator('#import-review').count():
   out['conflict_blocked']=True
   return out
  await page.get_by_role('button',name='Save Recipe',exact=True).click()
  cook=page.get_by_role('link',name='Start cooking')
  await expect(cook).to_be_visible()
  out['saved']=True
  if not (out['title_ok'] and out['yield_ok']):return out
  await page.get_by_role('button',name='Add to planner',exact=True).click()
  dialog=page.get_by_role('dialog')
  await dialog.locator('select:has(option[value=dinner])').select_option('dinner')
  await dialog.get_by_role('button',name='Add to planner',exact=True).click()
  await expect(page.get_by_text(' planned for ',exact=False)).to_be_visible()
  await page.goto(URL+'/shopping')
  await expect(page.locator('.shopping-item-copy').first).to_be_visible()
  shop=await page.locator('.shopping-item-copy').all_inner_texts()
  out['shopping_rows']=len(shop)
  out['suspect_shopping_rows']=[item.split('\n')[0] for item in shop
      if re.match(r'^(?:ingredient weight chart|choose one of these|schnitzel:|crumbled|life & travel|contact|about us)',item,re.I)]
  local['shopping']=shop
  if out.get('choice_saved'):
   out['choice_ok']=sum('chicken' in x.lower() for x in shop)==1 and not any(
    re.search(r'\b(?:turkey|veal|pork|beef)\b',x.split('\n')[0],re.I) for x in shop)
  await page.goto(URL+'/planner')
  await page.get_by_role('button',name='Actions for '+name,exact=True).click()
  await page.get_by_role('link',name='Cook this meal').click()
  await expect(page.locator('.cook-guide h1')).to_be_visible()
  chooser=page.locator('.cook-method-choice button')
  if await chooser.count(): await chooser.first.click()
  step=page.get_by_role('region',name='Current cooking step')
  traces=[]
  for _ in range(80):
   await expect(step).to_be_visible()
   traces.append(await step.get_by_role('heading',level=2).inner_text())
   finish=page.get_by_role('button',name='Finish steps',exact=True)
   if await finish.is_visible():
    await finish.click()
    await expect(page.get_by_role('heading',name='Ready to serve?')).to_be_visible()
    out['cook_cards']=len(traces)
    break
   await page.get_by_role('button',name='Next step',exact=True).click()
  local['cook']=traces
 except Exception as e:
  out['error']=str(e)[:600]
 finally:
  (home/(r['id']+'-'+kind+'-trace.json')).write_text(json.dumps(local,ensure_ascii=False))
  await c.close()
 return out
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
  lock=asyncio.Lock();limit=asyncio.Semaphore(4);ret=[]
  async def run(r,k):
   async with limit:
    a=await execute(browser,r,k,lock)
    ret.append(a)
    (home/'matrix.json').write_text(json.dumps(ret,ensure_ascii=False,indent=2))
    print(a['id'],a['kind'],*(a.get(k) for k in ('title_ok','yield_ok','ingredient_count','method_count','missing_source_action_rows','missing_measured_ingredient_rows','shopping_rows','cook_cards','rejected_at','error')),flush=True)
  jobs=[(r,'full') for r in data]
  split=[r for r in data if set(r['clips'])>=set(['whole','ingredients','method'])]
  jobs += [(r,k) for r in split for k in ['ing-then-method','method-then-ing']]
  jobs += [(r,k) for r in split[:3] for k in ['two-fills','repeat-method']]
  await asyncio.gather(*(run(r,k) for r,k in jobs))
  await browser.close()
asyncio.run(main())
