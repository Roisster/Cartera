"""Solo fuentes públicas. No recibe ningún dato de clientes."""
import csv,datetime as dt,json,re,urllib.request as http
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
today=str(dt.datetime.now(dt.timezone.utc).date())
funds={
 'IE000ZYRH0Q7':'https://www.blackrock.com/es/particulares/productos/345277/ishares-developed-world-index-fund-ie',
 'IE000QAZP7L2':'https://www.blackrock.com/es/particulares/productos/345276/ishares-emerging-markets-index-fund-ie-class-s-eur-acc',
 'IE00B42W4L06':'https://www.ch.vanguard/en/private-investor/product/fund/equity/9159/global-small-cap-index-fund',
 'IE00B18GC888':'https://www.ch.vanguard/en/private-investor/product/fund/bond/9197/global-bond-index-fund',
 'VIX':'https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv'}
# Primeros cierres públicos, serie EUR de referencia de xPerity anterior a la ventana móvil.
seed={'IE00B42W4L06':[437.045,439.6635,443.2917,441.1568,435.8783,435.1743,437.0976,430.6499],
      'IE00B18GC888':[98.3633,98.348,98.3574,98.6903,98.7776,98.838,99.0113,99.1668]}
def download(key):
 url=funds[key]
 with http.urlopen(http.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; xPerity/1.1)'}),timeout=24) as r:
  if not r.url.startswith('https://'+url.split('/')[2]+'/') and not (key=='VIX' and r.url.startswith('https://cdn.cboe.com/')):raise ValueError('host '+r.url.split('/')[2])
  s=r.read(8000000).decode('utf-8-sig')
 if key=='VIX':
  a=csv.DictReader(s.splitlines())
  if a.fieldnames!=['DATE','OPEN','HIGH','LOW','CLOSE']:raise ValueError('CSV')
  return [(dt.datetime.strptime(t['DATE'],'%m/%d/%Y').date(),float(t['CLOSE'])) for t in a]
 if key not in s or 'EUR' not in s:raise ValueError('ISIN o moneda')
 if 'blackrock' in url:
  a=re.findall(r'Date.UTC\((\d+),(\d+),(\d+)\),y:Number\(\(([.0-9]+)\)',s)
  return [(dt.date(int(y),int(m)+1,int(d)),float(p)) for y,m,d,p in a if 0<float(p)<1000]
 block=s.split('<europe-core-historical-prices ',1)[1].split('</europe-core-historical-prices>',1)[0]
 rows=[' '.join(re.sub('<[^>]*>',' ',x).split()) for x in re.findall(r'<tr.*?</tr>',block,re.S)]
 return [(dt.datetime.strptime(row.split('€')[0].strip(),'%d %b %Y').date(),float(row.split('€')[1].replace(',',''))) for row in rows if '€' in row]
def run(k):
 prior=old.get(k,{}).get('values',{}).copy()
 for d,v in zip([1,2,3,4,7,8,9,10],seed.get(k,[])):prior.setdefault('2026-12-%02d'%d,v)
 updated=False
 try:
  entries={}
  for day,val in download(k):
   f=str(day)
   if f<('2026-11-01' if k=='VIX' else '2026-12-01') or f>today:continue
   if day.weekday()>4 or (f in entries and entries[f]!=val):raise ValueError('fecha '+f)
   lo,hi={'VIX':(8,90),'IE00B42W4L06':(100,3000),'IE00B18GC888':(30,300)}.get(k,(3,100))
   if not lo<=val<=hi:raise ValueError('rango '+f)
   entries[f]=val
  if len(entries)<3:raise ValueError('sin serie')
  merged={**prior,**entries}
  if k!='VIX':
   prices=[merged[d] for d in sorted(merged)]
   if any(not .8<=v/u<=1.25 for u,v in zip(prices,prices[1:])):raise ValueError('salto inesperado')
  if prior and max(entries)<max(prior):raise ValueError('fuente atrasada')
  prior=merged
  updated=True
 except Exception as err:print('::warning::',k,str(err)[:80])
 print(k,updated,len(prior),sorted(prior.items())[-4:])
 return {'source':funds[k],'currency':'INDEX' if k=='VIX' else 'EUR','ok':updated,'values':dict(sorted(prior.items()))}
old=json.loads(Path('anterior.json').read_text())['series'] if Path('anterior.json').exists() else {}
with ThreadPoolExecutor(5) as pool:data=dict(zip(funds,pool.map(run,funds)))
if not old and not all(s['ok'] for s in data.values()):raise RuntimeError('inicio incompleto')
if not any(s['ok'] for s in data.values()):raise RuntimeError('no hay fuentes')
Path('precios.json').write_text(json.dumps(dict(schema=110,generated=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),series=data),ensure_ascii=True,indent=1)+'\n')
