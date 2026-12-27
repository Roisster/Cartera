import urllib.request as u, re,html,json
def get(url,data=None):
 req=u.Request(url,headers={'User-Agent':'Mozilla/5.0','Content-Type':'application/json'},data=data)
 with u.urlopen(req,timeout=12) as r:return r.read().decode()
for ident in ['IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06','IE00B18GC888']:
 try:
  s=html.unescape(get('https://markets.ft.com/data/funds/tearsheet/historical?s='+ident+':EUR'))
  for pat in [r'.{0,30}(?:symbol|issueId|xid|instrumentId|data-module-options|[0-9]{7,10}).{0,72}',r'<tr><td>.*?</tr>']:
   a=list(dict.fromkeys(re.findall(pat,s,re.I)))
   for x in a[:24 if ident=='IE000ZYRH0Q7' and len(a)<20 else 2]: print(ident,x[:270])
  print(ident,'ids',re.findall('[0-9]{7,11}',s)[:20])
  print(ident,get('https://query1.finance.yahoo.com/v1/finance/search?q='+ident)[:350])
 except Exception as e: print(ident,e)
