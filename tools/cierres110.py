import urllib.request as u, re
for ident in ['IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06','IE00B18GC888','VIX']:
 url='https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv' if ident=='VIX' else 'https://markets.ft.com/data/funds/tearsheet/historical?s='+ident+':EUR'
 try:
  with u.urlopen(u.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=15) as r:
   s=r.read().decode()
   print(ident,r.status,len(s),re.findall('.{0,15}symbolId.{0,30}',s,re.I)[:2],re.findall('<td[^>]*>([0-9.]+)</td>',s)[:4],s[-80:] if ident=='VIX' else '')
 except Exception as e: print(ident,str(e))
