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
 for j,url in enumerate(urls):
  try:
   with u.urlopen(u.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=10) as r:
    s=r.read().decode(errors='replace')
    print(i,j,len(s),i in s,repr(s.strip()[:55]),re.findall(r'.{0,26}(?:fileType=xls|12\.5118|12\.8967|437\.710|98\.783|price-history|dailyPrices|Historical NAV|historicalNav).{0,53}',s,re.I)[:3])
  except Exception as e: print(i,j,e)
with cf.ThreadPoolExecutor(4) as e:list(e.map(probe,funds))
