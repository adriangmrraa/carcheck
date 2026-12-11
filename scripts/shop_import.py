from pathlib import Path
from lxml import html
from decimal import Decimal, ROUND_HALF_UP
import json, re, argparse, time
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.error import HTTPError
parser=argparse.ArgumentParser(description="Read public Leoscanner listings; review prices before publishing.")
parser.add_argument('--snapshot',type=Path,help='Use saved public HTML instead of fetching.')
parser.add_argument('--pages',type=int,default=14)
parser.add_argument('--out',type=Path,default=Path('/tmp/carcheck-catalog-review.json'))
args=parser.parse_args()
if not 1<=args.pages<=30: parser.error('--pages must be in 1..30')
def pages():
 if args.snapshot:
  yield from (html.parse(str(f)) for f in sorted(args.snapshot.glob('leo-*.html'),key=lambda f:int(f.stem.split('-')[-1])))
  return
 prior=None
 for p in range(1,args.pages+1):
  url='https://www.leoscanner.com/productos/?page='+str(p)
  try:
   with urlopen(Request(url,headers={'User-Agent':'CarCheck-CatalogReview/1.0'}),timeout=15) as response:
    data=response.read(3_000_000)
  except HTTPError as e:
   raise SystemExit(f'Source returned HTTP {e.code} on page {p}; no snapshot written.')
  tree=html.fromstring(data)
  keys=tree.xpath('//*[@data-store and starts-with(@data-store,"product-item-name-")]/@data-store')
  if not keys or keys==prior:break
  prior=keys
  yield tree
  time.sleep(.7)
products={}
packs={
 'PACK 4 ESQUEMAS MERCOSUR (120GB)':('Pack 4 · Esquemas Mercosur','Cuatro recursos de consulta técnica para diagnóstico de taller.'),
 'PACK 7 ESQUEMAS MERCOSUR (170GB)':('Pack 7 · Diagnóstico Mercosur','Siete recursos de consulta para diagramas, componentes y procedimientos.'),
 'PACK 3 SOFT ONLINE VERSIONES 2026':('Pack 3 · Información técnica online','Tres recursos de información técnica en línea. Consultá vigencia y condiciones de acceso.'),
 'PACK 5 COBERTURA FULL':('Pack 5 · Cobertura ampliada','Paquete de actualización. Confirmá la cobertura y la licencia antes de elegirlo.'),
 'PACK 5 PARA SCANNER MULTIMARCA DELPHI':('Pack 5 · Equipos Delphi','Paquete dedicado a equipos Delphi compatibles. Confirmá modelo y versión antes de contratar.')
}
for tree in pages():
 for raw in tree.xpath('//script[@type="application/ld+json"]/text()'):
  try: j=json.loads(raw)
  except (ValueError,TypeError):continue
  if not isinstance(j,dict) or j.get('@type')!='Product':continue
  o=j.get('offers',{});name=j.get('name','').strip();url=o.get('url','')
  if url in products or not url.startswith('https://www.leoscanner.com/productos/') or o.get('priceCurrency')!='ARS':continue
  try: ref=Decimal(str(o['price']))
  except (ValueError,KeyError,ArithmeticError):continue
  if not ref.is_finite() or ref<=0:continue
  upper=name.upper()
  if upper in packs:
   name,summary=packs[upper];cat='Packs de actualización';brand='CAR CHECK';kind='pack'
  else:
   if not upper.startswith('SCANNER '):continue
   if re.search(r'\b(SOFT|SIMPLO|ODIS)\b|NOTEBOOK',upper):continue
   # Use hardware-only public variants; omit unrelated accessories and standalone software.
   brand=next((x for x in ['Autel','Thinkcar','Launch','Topdon','Delphi','Bosch','Texa','Otofix','Foxwell','Xtool','Mucar','Kingbolen'] if x.upper() in upper),'Otras marcas')
   cat='Motos' if 'MOTOS' in upper else ('Línea pesada' if 'PESAD' in upper or re.search(r'\bHD\b',upper) else ('Combos de equipos' if '+' in upper and ('PUNTA' in upper or 'CÁMARA' in upper or 'PROGRAMADOR' in upper) else 'Escáneres e interfaces'))
   name=re.sub(r'^SCANNER\s+(?:MULTIMARCA\s+)?','',name,flags=re.I).title().replace(' Obd2',' OBD2').replace(' Tpms',' TPMS').replace(' Ps100',' PS100').replace(' Mx900',' MX900').replace('Crp','CRP').replace('Ms9','MS9').replace(' HD',' HD').replace(' Máxisys',' MaxiSys')
   summary={'Motos':'Equipo de diagnóstico para motos. Confirmá las marcas y funciones compatibles.','Línea pesada':'Equipo para diagnóstico de vehículos de línea pesada. Consultá marcas, adaptadores y cobertura.','Combos de equipos':'Conjunto de escáner y accesorio. Confirmá componentes y compatibilidad de la variante.','Escáneres e interfaces':'Equipo de diagnóstico para taller. Consultá cobertura por marca, modelo y año.'}[cat]
   kind='dongle' if 'TOPSCAN' in upper else ('hand' if 'AL549' in upper or 'CRP129' in upper else 'tablet')
  products[url]={'id':url.rstrip('/').split('/')[-1],'name':name,'brand':brand,'category':cat,'kind':kind,'summary':summary,'priceCents':int((ref*70).quantize(Decimal('1'),rounding=ROUND_HALF_UP)),'referenceCents':int((ref*100).quantize(Decimal('1'),rounding=ROUND_HALF_UP)),'source':url,'currency':'ARS','sourceStock':o.get('availability','').split('/')[-1]}
order=['scanner-autel-mx900','pack-4-esquemas-mercosur-1du4c','scanner-thinkcar-reader-8-ds4fu','scanner-launch-crp359-1bjc4','pack-7-esquemas-mercosur-1idov','scanner-obd2-abs-autel-autolink-al549-7t77n','scanner-multimarca-topdon-topscan-pro-ifozb','pack-3-soft-online-versiones-2026-1m2fp','scanner-multimarca-linea-pesada-launch-crp129-hd-1wpje','scanner-autel-maxisys-ms906max']
p=list(products.values()); found={v['id'] for v in p};assert set(order)<=found,set(order)-found
p.sort(key=lambda v:(order.index(v['id']) if v['id'] in order else 99,v['brand'],v['name']))
args.out.write_text(json.dumps({'asOf':datetime.now(timezone.utc).date().isoformat(),'featured':order,'items':p},ensure_ascii=False,indent=2)+'\n')
print(len(p),len(order))
