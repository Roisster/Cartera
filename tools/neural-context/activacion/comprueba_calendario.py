"""Contrasta la regla de cada folleto con los VL ya publicados (serie incluida en index.html, 2025-2026). No usa 2022-2024."""
import json,pathlib,datetime as dt
s=(pathlib.Path(__file__).resolve().parents[3]/'index.html').read_text();S=[x[0] for x in json.JSONDecoder().raw_decode(s[s.index('const engine=giros177(')+22:])[0][0]]
VAN={'2025-01-01','2025-04-18','2025-12-25','2026-01-01','2026-04-03'}
IRUK=VAN|{'2025-04-21','2025-05-05','2025-05-26','2025-08-25','2025-12-26','2026-04-06','2026-05-04','2026-05-25','2026-08-31'}
NY={'2025-01-09','2025-01-20','2025-02-17','2025-05-26','2025-06-19','2025-07-04','2025-09-01','2025-11-27','2026-01-19','2026-02-16','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26'}
for n,p,r in zip(('World','Emergentes','Small-Cap','Global Bond'),S,(IRUK|NY,IRUK,VAN,VAN)):
    d={x[0] for x in p};a,b=min(d),max(d);L=[(dt.date.fromisoformat(a)+dt.timedelta(i)) for i in range((dt.date.fromisoformat(b)-dt.date.fromisoformat(a)).days+1)];L=[x.isoformat() for x in L if x.weekday()<5]
    sin={x for x in L if x not in d};reg={x for x in r if a<=x<=b}
    print(f'{n}: {a} a {b}, {len(L)} laborables, {len(sin)} sin VL, {len(sin&reg)} previstos por la regla | sin VL y no previstos: {sorted(sin-reg)} | previstos y con VL: {sorted(reg-sin)}')
