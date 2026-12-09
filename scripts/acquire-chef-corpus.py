import html as htmlmod, json, os, re, sys
from urllib.request import Request, urlopen
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from threading import Semaphore
from urllib.parse import urlsplit
from lxml import html

RUN=Path(os.environ.get('CHEF_AUDIT_DIR', '/tmp/plan-and-plate-chef-audit'))
RUN.mkdir(parents=True, exist_ok=True)
MANIFEST=Path(__file__).resolve().parents[1]/'docs/lab/chef-audit-sources.tsv'
def cls(c):return "contains(concat(' ',normalize-space(@class),' '), ' "+c+" ')"
def sel(el,c):return el.xpath(".//*["+cls(c)+"]")
def clean(s):return re.sub(r'\s+',' ',s.replace('\u200b','')).strip()
def txt(el):return clean(el.text_content())
def first(el,c):return next((txt(n) for n in sel(el,c)),'')
def ordered(d,cs):return [t for n in d.xpath(".//*["+' or '.join(map(cls,cs))+"]") if (t:=txt(n))]
def all_dicts(obj):
 if isinstance(obj,dict):
  yield obj
  for val in obj.values(): yield from all_dicts(val)
 elif isinstance(obj,list):
  for val in obj:yield from all_dicts(val)
def from_html(text):
 try:return txt(html.fromstring('<span>'+text+'</span>'))
 except Exception:return clean(htmlmod.unescape(text))
def steps_schema(obj):
 if isinstance(obj,str):
  return [from_html(x) for x in re.split(r'\n\s*\n',obj) if x.strip()]
 if isinstance(obj,list):
  return [v for x in obj for v in steps_schema(x)]
 if isinstance(obj,dict):
  typ=obj.get('@type')
  if typ=='HowToSection':
   return ([from_html(obj['name'])+':'] if obj.get('name') else [])+steps_schema(obj.get('itemListElement',[]))
  if 'text' in obj:return steps_schema(obj['text'])
  return steps_schema(obj.get('itemListElement',[]))
 return []
def get_schema(doc):
 for script in doc.xpath(".//script[@type='application/ld+json']"):
  try: root=json.loads(script.text or '{}')
  except (ValueError,TypeError):continue
  for item in all_dicts(root):
   t=item.get('@type',[])
   if (t=='Recipe' or isinstance(t,list) and 'Recipe' in t) and item.get('recipeIngredient') and item.get('recipeInstructions'):
    return item
 return {}
def extract(data,url,id):
 d=html.fromstring(data,parser=html.HTMLParser(encoding='utf-8'))
 schema=get_schema(d)
 title=first(d,'wprm-recipe-name') or from_html(schema.get('name','')) or next((txt(n) for n in d.xpath('.//h1')),'')
 ingredient_section=sel(d,'wprm-recipe-ingredients-container')
 if ingredient_section:
  ingredients=ordered(ingredient_section[0],['wprm-recipe-ingredient-group-name','wprm-recipe-ingredient'])
  methods=ordered(sel(d,'wprm-recipe-instructions-container')[0],['wprm-recipe-instruction-group-name','wprm-recipe-instruction-text'])
  yield_text=first(d,'wprm-recipe-servings') or str(schema.get('recipeYield',''))
  adapter='visible WordPress card'
 elif sel(d,'ingredients-list') and sel(d,'recipe-steps'):
  ingredients=[txt(n) for n in sel(d,'ingredients-list')[0].xpath('.//h2|.//h3|.//h4|.//li|.//p') if txt(n)]
  methods=[txt(n) for n in sel(d,'recipe-steps')[0].xpath('.//li') if txt(n)]
  yield_text=next((txt(n) for n in d.xpath(".//*[contains(@class,'yield')]") if 0<len(txt(n))<80 and re.search(r'\d',txt(n))), str(schema.get('recipeYield','')))
  adapter='visible baking card'
 elif sel(d,'c-recipe-ingredients') and sel(d,'c-recipe__method'):
  box=sel(d,'c-recipe-ingredients')[0];rows=box.xpath('.//tr|.//li') or [n.getparent() for n in sel(box,'c-recipe-ingredients__measurement')]
  ingredients=[clean(' '.join(n.itertext())) for n in rows if txt(n)]
  methods=[txt(n) for n in sel(d,'c-recipe__method')[0].xpath('.//li|.//p') if txt(n)]
  yield_text=next((x.strip() for x in d.xpath(".//text()[contains(.,'Serves ')]") if re.fullmatch(r'\s*Serves\s+\d+\s*',x)),str(schema.get('recipeYield','')))
  adapter='visible Shopify card'
 elif schema:
  ingredients=[from_html(x) for x in schema.get('recipeIngredient',[])]
  methods=steps_schema(schema.get('recipeInstructions'))
  yield_text=str(schema.get('recipeYield',''))
  adapter='publisher recipe-card data'
 else:raise ValueError('no recipe card found')
 if not (title and len(ingredients)>=3 and len(methods)>=2): raise ValueError(f'incomplete extraction {len(ingredients)}/{len(methods)}')
 if len(ingredients)>95 or len(methods)>80:raise ValueError('extraction appears to contain more than one card')
 ym=re.search(r'\b(\d{1,3})\b',yield_text)
 serving=int(ym[1]) if ym and 0<int(ym[1])<=100 else None
 method_text='\n\n'.join(methods)
 ingredients_text='\n'.join(ingredients)
 header=title+(f'\nServings: {serving}' if serving else '')
 return dict(id=id,url=url,title=title,servings=serving,original_yield=yield_text,ingredients=ingredients,method=methods,adapter=adapter,header=header,ingredient_text=ingredients_text,method_text=method_text)
def main():
 group=sys.argv[1]
 desired=40 if group=='dev' else 10
 if group not in {'dev','holdout'}: raise SystemExit('Choose dev or holdout')
 candidates=[line.strip().split('\t') for line in MANIFEST.read_text().splitlines() if line.startswith(group+'\t')]
 gates={urlsplit(u).netloc:Semaphore(2) for _,_,u in candidates}
 def fetch(row):
  _,id,url=row
  try:
   with gates[urlsplit(url).netloc]:
    with urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0','Accept':'text/html'}),timeout=14) as reply:
     data=reply.read();real=reply.url
    value=extract(data,real,id)
    return value,None
  except Exception as e:
   return None,f'{id}: {e}'
 valid=[]
 with ThreadPoolExecutor(max_workers=14) as pool:
  for value,error in pool.map(fetch,candidates):
   if error: print(error,flush=True)
   if value:
    valid.append(value)
    print(value['id'],value['adapter'],len(value['ingredients']),len(value['method']),flush=True)
 picked=[]
 for v in valid:
  if v['url'] not in [x['url'] for x in picked]:
   picked.append(v)
  if len(picked)==desired:break
 (RUN/(group+'.json')).write_text(json.dumps(picked,ensure_ascii=False))
 print('SELECTED',len(picked),'of',desired,'valid:',len(valid),flush=True)
 if len(picked) != desired: raise SystemExit(1)

if __name__ == '__main__':
 main()
