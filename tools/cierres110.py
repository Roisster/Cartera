import urllib.request as u, re,html,json
def get(url,data=None):
 req=u.Request(url,headers={'User-Agent':'Mozilla/5.0','Content-Type':'application/json'},data=data)
 with u.urlopen(req,timeout=12) as r:return r.read().decode()
import datetime as dt,concurrent.futures as cf
funds={'IE000ZYRH0Q7':('0P0001XF40.F','1009295466'),'IE000QAZP7L2':('0P0001XF3Z.F','1009291676'),'IE00B42W4L06':('0P0000XR9M.F','53050769'),'IE00B18GC888':('0P00012I69.F','72731967')}
def probe(i):
 sym,sid=funds[i]
 try:
  r=json.loads(get('https://query1.finance.yahoo.com/v8/finance/chart/'+sym+'?range=1y&interval=1d'))['chart']['result'][0]
  pairs=[(str(dt.datetime.fromtimestamp(x,dt.timezone.utc).date()),y) for x,y in zip(r['timestamp'],r['indicators']['quote'][0]['close'])]
  print(i,r['meta']['currency'],r['meta']['symbol'],len(pairs),pairs[-7:])
 except Exception as e: print(i,'Yahoo',e)
 try:
  req=dict(days=60,dataNormalized=False,dataPeriod='Day',dataInterval=1,realtime=False,yFormat='0.######',timeFrame='3M',openingHour=8,closingHour=16,timeFormat='HH:mm',charts=[dict(parameters=[],indicators=[dict(symbol=sid,name='Close',parameters=[])],overlays=[],chartType='Line')])
  s=get('https://markets.ft.com/data/equities/ajax/getChartData',json.dumps(req).encode())
  print(i,'chart',s[:105],s[-160:])
 except Exception as e: print(i,'FT',e)
 try:
  s=get('https://markets.ft.com/data/equities/ajax/get-historical-prices?startDate=2026%2F12%2F01&endDate=2026%2F12%2F26&symbol='+sid)
  print(i,'hist',json.loads(s)['html'][:240])
 except Exception as e: print(i,'hist',e)
with cf.ThreadPoolExecutor(4) as e:list(e.map(probe,funds))
