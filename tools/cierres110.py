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
 'VIX':'https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv',
 'IE00BDRK7L36':'https://www.blackrock.com/es/particulares/productos/287906/ishares-europe-index-fund-ie',
 'IE000N4ZYX28':'https://www.blackrock.com/es/particulares/productos/345272/ishares-us-index-fund-ie'}
CORE=tuple(funds)[:5]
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
  if key in ('IE00BDRK7L36','IE000N4ZYX28'):
   # ISIN del módulo principal de la ficha, no una fila de otra clase.
   if not re.search(r'ISIN\s*<div class="as-of-date"[^>]*>.*?</div>\s*</div>\s*<div class="data">\s*'+key+r'\s*</div>',s,re.S):raise ValueError('clase exacta')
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
# v115. Solo cocientes diarios de mercado para calcular la innovación de Kalman.
# Ningún fallo adicional puede bloquear los cuatro fondos y el VIX.
SP_ORIGIN='2026-12-23'
def parse_sp(raw,chart=False):
 if chart:
  j=json.loads(raw)
  if str(j.get('symbol','_SPX')).lstrip('_')!='SPX':raise ValueError('símbolo')
  items=[(r['date'][:10],float(r['close'])) for r in j['data'] if r.get('close') is not None]
 else:
  items=[]
  for row in csv.DictReader(raw.splitlines()):
   d=row.get('DATE') or row.get('Date')
   p=row.get('CLOSE') or row.get('SPX') or row.get('Close')
   if d and p:items.append((str(dt.datetime.strptime(d,'%m/%d/%Y').date()) if '/' in d else d[:10],float(p)))
 result={}
 for d,v in items:
  if d<SP_ORIGIN or d>=today:continue
  if str(dt.date.fromisoformat(d))!=d or dt.date.fromisoformat(d).weekday()>4 or not 1000<v<30000 or (d in result and result[d]!=v):raise ValueError('dato SPX')
  result[d]=v
 if SP_ORIGIN not in result or len(result)<2:raise ValueError('serie SPX')
 return result
def ratios(prev,vix):
 out=dict(prev)
 # La bolsa de Nueva York cierra algunas sesiones en las que sí hay VIX.
 holidays=set('2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24'.split())
 dates=sorted(d for d in vix if SP_ORIGIN<=d<today and d not in holidays)
 if not dates or dates[0]!=SP_ORIGIN:return out
 for host,path,chart in [('cdn.cboe.com','us_indices/daily_prices/SPX_History.csv',False),('cdn.cboe.com','delayed_quotes/charts/historical/_SPX.json',True),('cdn-api.cboe.com','us_indices/daily_prices/SPX_History.csv',False)]:
  try:
   url='https://'+host+'/api/global/'+path
   req=http.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; xPerity/1.1)'})
   with http.urlopen(req,timeout=12) as res:
    if not res.url.startswith(('https://cdn.cboe.com/','https://cdn-api.cboe.com/')):raise ValueError('fuente')
    closes=parse_sp(res.read(8000000).decode('utf-8-sig'),chart)
   latest=max(closes);ds=[d for d in dates if d<=latest]
   if ds!=sorted(d for d in closes if d<=ds[-1]):raise ValueError('fechas de EE. UU. incoherentes')
   changes={b:closes[b]/closes[a] for a,b in zip(ds,ds[1:])}
   if not changes or not all(.70<z<1.30 for z in changes.values()):raise ValueError('serie incompleta')
   if len(changes)>=len(out):out=changes
   if dates[-1] in out:break
  except Exception as err:print('::warning::SPX',str(err)[:80])
 print('Factores de Kalman hasta',max(out,default='sin actualizar'))
 return out
# BAA10Y: fuente oficial FRED. Observación en puntos porcentuales.
# Primera fecha de disponibilidad = fecha de recepción en el servidor (no fecha
# económica). Una revisión posterior no sustituye un cierre ya archivado.
CREDIT_URL='https://fred.stlouisfed.org/graph/fredgraph.csv?id=BAA10Y&cosd=2026-12-19'
CREDIT_TABLE='https://fred.stlouisfed.org/data/BAA10Y'
CREDIT_TEXT='https://fred.stlouisfed.org/data/BAA10Y.txt'
def parse_credit(raw,kind):
 if kind=='csv':
  rd=csv.DictReader(raw.splitlines())
  if not rd.fieldnames or rd.fieldnames[-1]!='BAA10Y' or rd.fieldnames[0] not in ('DATE','observation_date'):raise ValueError('CSV BAA10Y')
  pairs=[(r[rd.fieldnames[0]],r['BAA10Y']) for r in rd]
 else:
  if 'BAA10Y' not in raw or 'Federal Reserve Bank of St. Louis' not in raw:raise ValueError('tabla BAA10Y')
  clean=re.sub(r'<[^>]+>',' ',raw)
  pairs=re.findall(r'(\d{4}-\d{2}-\d{2})\s+([0-9]+(?:\.[0-9]+)?|\.)(?=\s|$)',clean)
 out={}
 for f,v in pairs:
  if f<'2026-12-19' or f>=today or not v or v=='.':continue
  if str(dt.date.fromisoformat(f))!=f or dt.date.fromisoformat(f).weekday()>4:raise ValueError('fecha BAA10Y')
  val=float(v)
  if not 0<val<30 or (f in out and out[f]!=val):raise ValueError('valor BAA10Y')
  out[f]=val
 if not out:raise ValueError('sin datos de crédito')
 return out
def credit(previous):
 prior=previous.get('values',{}).copy();seen=previous.get('available',{}).copy()
 # Semilla puntual contrastada el 29/12/2026 en la tabla de FRED:
 # https://fred.stlouisfed.org/data/BAA10Y (actualizada 24/12/2026).
 # No se finge que estuviera disponible en la app antes de esta fecha.
 for f,v in {'2026-12-21':1.56,'2026-12-22':1.58,'2026-12-23':1.58}.items():
  if f<today:prior.setdefault(f,v);seen.setdefault(f,'2026-12-29')
 for url,kind in [(CREDIT_URL,'csv'),(CREDIT_TEXT,'table'),(CREDIT_TABLE,'table')]:
  try:
   with http.urlopen(http.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; xPerity/1.1)'}),timeout=15) as res:
    if not res.url.startswith('https://fred.stlouisfed.org/'):raise ValueError('fuente')
    entries=parse_credit(res.read(8000000).decode('utf-8-sig'),kind)
   if prior and max(entries)<max(prior):raise ValueError('fuente atrasada')
   for f,v in entries.items():
    if f in prior and prior[f]!=v:print('::warning::Revision crédito',f,'conservada',prior[f]);continue
    prior[f]=v;seen.setdefault(f,today)
   print('BAA10Y',True,len(prior),sorted(prior.items())[-3:])
   return {'source':url,'currency':'PERCENT','ok':True,'values':dict(sorted(prior.items())),'available':dict(sorted(seen.items()))}
  except Exception as ex:print('::warning::BAA10Y',str(ex)[:100])
 print('BAA10Y',False,len(prior),sorted(prior.items())[-3:])
 return {'source':CREDIT_TABLE,'currency':'PERCENT','ok':False,'values':dict(sorted(prior.items())),'available':dict(sorted(seen.items()))}
previous=json.loads(Path('anterior.json').read_text()) if Path('anterior.json').exists() else {}
old=previous.get('series',{})
with ThreadPoolExecutor(8) as pool:data=dict(zip(funds,pool.map(run,funds)))
if not old and not all(data[k]['ok'] for k in CORE):raise RuntimeError('inicio incompleto')
if not any(s['ok'] for s in data.values()):print('::warning::Sin fuentes de VL nuevas; conservar archivo anterior y comprobar crédito.')
try:market=ratios(previous.get('sp115',{}),data['VIX']['values'])
except Exception as ex:
 print('::warning::Datos auxiliares de Kalman',str(ex)[:90])
 market=previous.get('sp115',{})
Path('precios.json').write_text(json.dumps(dict(schema=110,generated=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),series=data,sp115=market,credit110=credit(previous.get('credit110',{}))),ensure_ascii=True,indent=1)+'\n')
