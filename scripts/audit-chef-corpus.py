"""Source cards are kept outside the repo; report stores links and observations."""
from pathlib import Path
import argparse, asyncio, json, re, unicodedata, os
from playwright.async_api import async_playwright, expect

AP=argparse.ArgumentParser()
AP.add_argument('source',type=Path)
AP.add_argument('result',type=Path)
AP.add_argument('--url',default='http://127.0.0.1:4192')
AP.add_argument('--workers',type=int,default=5)
AP.add_argument('--baseline',action='store_true')
AP.add_argument('--clipboard',action='store_true',help='Use the captured browser clipboard rather than the clean card')
AP.add_argument('--require-auto',action='store_true',help='Stop rather than filling missing title or servings')
AP.add_argument('--servings',type=int,help='Set the planned servings explicitly')
AP.add_argument('--route',help='Choose the given method or variation instead of the first')
AP.add_argument('--shopping',action='store_true',help='Plan the recipe and capture its Shopping rows before starting Cook')
args=AP.parse_args()
rows=json.loads(args.source.read_text())
frac={'½':'1/2','¼':'1/4','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'}
def key(x):
 for f,a in frac.items():x=x.replace(f,' '+a)
 x=unicodedata.normalize('NFKD',x.casefold())
 x=re.sub(r'(?<=\d)[–—](?=\d)',' to ',x)
 x=x.replace('–',' ').replace('—',' ')
 return ' '.join(re.findall(r'\w+',x,flags=re.UNICODE))

def missing_method(rows,method,notes):
 have=key(method+' '+notes)
 return [{'row':idx+1,'words':len(key(row).split()),'preview':' '.join(row.split(' ')[:7])}
     for idx,row in enumerate(rows)
     if re.search(r'[.!?]',row) and len(key(row).split())>=6 and key(row) not in have]

def questionable_ingredients(rows,ingredients):
 present=key(ingredients)
 return [{'row':idx+1,'preview':' '.join(row.split(' ')[:5])}
     for idx,row in enumerate(rows)
     if re.search(r'^(?:▢\s*)?(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞]|a pinch|a handful)',row,re.I) and key(row) not in present]

async def execute(browser,row,ordinal,clip):
 width=[390,1280][ordinal%2]
 context=await browser.new_context(viewport={'width':width,'height':880},has_touch=width==390,is_mobile=width==390,permissions=['clipboard-read','clipboard-write'])
 page=await context.new_page()
 page.set_default_timeout(9000)
 result={k:row[k] for k in ['id','url','title','adapter','servings']}
 result.update(width=width,manual_yield=False,split=ordinal%5==4)
 try:
  await page.goto(args.url+'/recipes/add')
  await page.get_by_role('button',name='Paste Recipe',exact=True).click()
  box=page.get_by_role('textbox',name='Pasted recipe text')
  ing=row['header']+'\n\nIngredients\n'+row['ingredient_text']
  method='Instructions\n'+row['method_text']
  parts=[method,'\n\n'+ing] if result['split'] else [ing+'\n\n'+method]
  if args.clipboard:
   parts=[row['clipboard']]
   result['split']=False
  for part in parts:
   async with clip:
    await page.evaluate('text => navigator.clipboard.writeText(text)',part)
    await box.focus()
    await box.press('Control+End')
    await box.press('Control+V')
  await page.get_by_role('button',name='Fill form').click()
  namefield=page.locator('input[name=name]')
  result['saved_title']=await namefield.input_value()
  if not result['saved_title']:
   if args.require_auto: raise ValueError('automatic import: title missing')
   result['manual_title']=True
   await namefield.fill(row['title'])
  servingfield=page.locator('[name=servings]')
  detected=await servingfield.input_value()
  result['detected_yield']=detected
  if not detected:
   if args.require_auto: raise ValueError('automatic import: servings missing')
   result['manual_yield']=True
   await servingfield.fill(str(row['servings'] or 4))
  ingredients=await page.locator('textarea[name=ingredients]').input_value()
  saved_method=await page.locator('textarea[name=method]').input_value()
  notes=await page.locator('textarea[name=notes]').input_value()
  result['missing_action_candidates']=missing_method(row['method'],saved_method,notes)
  result['ingredient_candidates']=questionable_ingredients(row['ingredients'],ingredients)
  result['entered_ingredient_count']=len(ingredients.splitlines())
  result['raw_ingredient_count']=len(row['ingredients'])
  result['source_method_rows']=len(row['method'])
  result['source_card_note']=row['original_yield']
  await page.get_by_role('button',name='Save Recipe',exact=True).click()
  cook=page.get_by_role('link',name='Start cooking')
  await expect(cook).to_be_visible()
  if not args.baseline and ordinal%3==1 and int(detected or row['servings'] or 4)<98:
   plus=page.get_by_role('button',name='More servings')
   await plus.click()
   await plus.click()
   result['scaled']=True
  if args.shopping:
   variant=page.get_by_label('Recipe variation', exact=False)
   if args.route and await variant.count():
    await variant.select_option(label=args.route)
   await page.get_by_role('button',name='Add to planner',exact=True).click()
   dialog=page.get_by_role('dialog')
   if args.servings:
    await dialog.get_by_role('spinbutton',name='Servings').fill(str(args.servings))
   await dialog.get_by_role('button',name='Add to planner',exact=True).click()
   await expect(page.get_by_text(' planned for ',exact=False).last).to_be_visible()
   await page.goto(args.url+'/shopping')
   await expect(page.locator('.shopping-item-copy').first).to_be_visible()
   result['shopping']=await page.locator('.shopping-item-copy').evaluate_all(
    "(nodes) => nodes.map((n) => [n.querySelector('strong')?.textContent, n.parentElement.querySelector('.shopping-quantity')?.textContent || ''])")
   await page.goto(args.url+'/planner')
   await page.get_by_role('button',name='Actions for '+result['saved_title'],exact=True).click()
   await page.get_by_role('link',name='Cook this meal').click()
  else:
   await cook.click()
  await expect(page.locator('.cook-guide h1')).to_be_visible()
  links=await page.locator('.cook-method-choice button').all_inner_texts()
  result['choice_routes']=len(links)
  result['choice_labels']=links
  if links:
   locator=page.locator('.cook-method-choice button')
   await (locator.get_by_text(args.route,exact=True) if args.route else locator.first).click()
  await expect(page.get_by_role('region',name='Current cooking step')).to_be_visible()
  result['cook_yield']=await page.locator('.cook-guide .eyebrow').inner_text()
  warned=[]
  flags=0
  ungrounded=0
  no_measure=0
  stage_set=set()
  traces=[]
  for i in range(90):
   region=page.get_by_role('region',name='Current cooking step')
   await expect(region).to_be_visible()
   trace=await region.evaluate("""el => ({
      stage: el.querySelector('.cook-progress')?.textContent?.trim(),
      text: el.querySelector('h2')?.innerText?.trim(),
      original: el.querySelector('.cook-original p')?.textContent?.trim(),
      prep: Array.from(el.querySelectorAll('.cook-step-measures li'),e=>e.textContent.trim()),
      warnings: Array.from(el.querySelectorAll('.cook-check-amount'),e=>e.textContent.trim()),
      timers: Array.from(el.querySelectorAll('.cook-presets button'),e=>e.textContent.trim()),
      overflow: document.documentElement.scrollWidth > innerWidth,
    })""")
   if not trace['text']:raise Exception(f'empty step {i+1}')
   orig=trace['original'] or trace['text']
   if key(orig) not in key(saved_method):ungrounded+=1
   if trace['overflow']:result['overflow']=True
   if trace['warnings']:
    warned.append(i+1)
    flags+=len(trace['warnings'])
   if not trace['prep']:no_measure+=1
   if trace['stage']:stage_set.add(trace['stage'])
   traces.append(trace)
   finish=page.get_by_role('button',name='Finish steps',exact=True)
   if await finish.is_visible():
    await finish.click()
    await expect(page.get_by_role('heading',name='Ready to serve?')).to_be_visible()
    break
   await page.get_by_role('button',name='Next step',exact=True).click()
  else: raise Exception('exceeded 90 cooking cards')
  result.update(complete=True,steps=len(traces),warnings=flags,warned_cards=warned,no_measure_cards=no_measure,stages=len(stage_set),ungrounded=ungrounded)
  # Raw traces only in local temporary report, not in committed metrics.
  args.result.parent.joinpath(args.result.stem+'-traces').mkdir(exist_ok=True)
  args.result.parent.joinpath(args.result.stem+'-traces',row['id']+'.json').write_text(json.dumps(dict(traces=traces,ingredients=ingredients,method=saved_method,notes=notes),ensure_ascii=False))
 except Exception as exc:
  result.update(complete=False,error=str(exc)[:500],location=page.url)
 finally:
  await context.close()
 return result

async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
  limiter=asyncio.Semaphore(args.workers)
  clip=asyncio.Lock()
  results=[None]*len(rows)
  async def run(row,idx):
   async with limiter:
    r=await execute(browser,row,idx,clip)
    results[idx]=r
    args.result.write_text(json.dumps([x for x in results if x],indent=2,ensure_ascii=False))
    print(row['id'],r.get('complete'),r.get('steps'),len(r.get('missing_action_candidates',[])),len(r.get('ingredient_candidates',[])),r.get('warnings'),r.get('error',''),flush=True)
  await asyncio.gather(*(run(row,i) for i,row in enumerate(rows)))
  await browser.close()
asyncio.run(main())
