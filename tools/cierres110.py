import urllib.request as u, re,html,json
def get(url,data=None):
 req=u.Request(url,headers={'User-Agent':'Mozilla/5.0','Content-Type':'application/json'},data=data)
 with u.urlopen(req,timeout=12) as r:return r.read().decode()
import datetime as dt,concurrent.futures as cf
funds={'IE000ZYRH0Q7':('0P0001XF40.F','1009295466'),'IE000QAZP7L2':('0P0001XF3Z.F','1009291676'),'IE00B42W4L06':('0P0000XR9M.F','53050769'),'IE00B18GC888':('0P00012I69.F','72731967')}
def probe(i):
 sym,sid=funds[i];n=list(funds).index(i)
 if n<2:
  url='https://www.blackrock.com/es/particulares/productos/'+['345277/ishares-developed-world-index-fund-ie','345276/ishares-emerging-markets-index-fund-ie-class-s-eur-acc'][n]
  urls=[url,url+'/1478358465952.ajax?fileType=xls&fileName=history&dataType=fund',url.replace('/es/particulares/productos/','/uk/individual/products/')+'/1478358465952.ajax?fileType=xls&fileName=history&dataType=fund']
 else:
  fund=['9159','9197'][n-2]
  urls=['https://www.vanguardinvestor.co.uk/api/fund-data/'+fund+'/S/price-history?startDate=2026-12-01&endDate=2026-12-25','https://www.ch.vanguard/en/private-investor/product/fund/'+['equity/9159/global-small-cap-index-fund','bond/9197/global-bond-index-fund'][n-2],'https://www.vanguard.co.uk/professional/product/fund/'+['equity/9159/global-small-cap-index-fund','bond/9197/global-bond-index-fund'][n-2]]
 url=urls[0 if n<2 else 1]
 s=get(url)
 if n<2:
  r=re.findall(r'Date.UTC\((\d+),(\d+),(\d+)\),y:Number\(\(([.0-9]+)\)',s)
  print(i,len(r),r[:1],r[-2:])
 else:
  rows=[re.sub('<[^>]*>',' ',x) for x in re.findall(r'<tr.*?</tr>',s,re.S)]
  rows=[' '.join(x.split()) for x in rows if '€' in x]
  print(i,len(rows),rows[:5],rows[-2:])
  print(i,'json',re.findall(r'.{0,85}(?:437\.710|98\.783|nav-prices|price-history|/prices|PriceHistory|historical-prices|historicalPrices).{0,79}',s,re.I)[-5:])
  print(i,'xls',re.findall(r'.{0,61}(?:csv|xlsx|\.xls|product-snapshot|fund-data).{0,61}',s,re.I)[-5:])
with cf.ThreadPoolExecutor(4) as e:list(e.map(probe,funds))
