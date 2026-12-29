"""Noticias GDELT GKG con hora de publicación. Agregados por tema y región; no se guarda texto."""
import sys,re,io,zipfile,json,datetime as dt,urllib.request as U,time
from concurrent.futures import ProcessPoolExecutor
B='https://storage.googleapis.com/data.gdeltproject.org/'
TOP={'monetaria':['ECON_INTEREST_RATES','ECON_CENTRALBANK','ECON_INFLATION','ECON_DEFLATION'],
'bolsa':['ECON_STOCKMARKET'],'empresa':['ECON_EARNINGSREPORT','ECON_IPO','ECON_BANKRUPTCY'],'empleo':['UNEMPLOYMENT'],
'comercio':['ECON_TRADE_DISPUTE','ECON_FREETRADE','SANCTIONS','ECON_BOYCOTT'],'geopolitica':['ARMEDCONFLICT','TERROR','MILITARY'],
'energia':['ECON_OILPRICE','ENV_OIL','ECON_GASOLINEPRICE'],'deuda':['ECON_DEBT','ECON_SOVEREIGN_DEBT','ECON_BUDGET_DEFICIT'],'salud':['HEALTH_PANDEMIC']}
IX={t.encode():i for i,v in enumerate(TOP.values()) for t in v};K=len(TOP)
RX=re.compile(rb'(?:^|;)('+b'|'.join(sorted(IX,key=len,reverse=True))+rb')(?=;|$)')
DM=set(b'US UK GM FR JA CA SZ AS NL SP IT SW BE DA NO FI EI AU PO SN HK IS NZ'.split());EM=set(b'CH IN KS TW BR MX SF SA ID TH MY PL TU AE QA KU RP CI CO PE HU EG GR EZ'.split())
LOC=re.compile(rb'(?:^|;)\d#[^#]*#([A-Z]{2})#')
def parse(raw,v2):
    # regiones: 0 todas, 1 desarrollados, 2 emergentes. Medidas: artículos, suma de tono, muy negativos
    A=[[[0,0.,0] for _ in range(3)] for _ in range(K+1)];n=[0,0,0]
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        for l in z.open(z.namelist()[0]):
            f=l.split(b'\t')
            if v2:
                if len(f)<16:continue
                th,lo,to,w=f[7],f[9],f[15],1
            else:
                if len(f)<8 or not f[1].isdigit():continue
                th,lo,to,w=f[3],f[4],f[7],int(f[1])
            L=set(LOC.findall(lo));R=[0]+([1] if L&DM else [])+([2] if L&EM else [])
            for r in R:n[r]+=w
            if not th:continue
            S={IX[t] for t in RX.findall(th)}
            if not S:continue
            try:t=float(to.split(b',',1)[0])
            except ValueError:continue
            if S&{0,1,2,3,4,7}:S.add(K)
            for i in S:
                for r in R:a=A[i][r];a[0]+=w;a[1]+=w*t;a[2]+=w*(t<-4)
    return dict(n=n,a=A)
def get(u):
    for k in range(4):
        try:return U.urlopen(B+u,timeout=60).read()
        except U.HTTPError as e:
            if e.code==404:return None
        except Exception:pass
        time.sleep(1+k)
def job(a):
    d,h=a
    if h is None:
        r=get(f'gkg/{d}.gkg.csv.zip');s=d
        if r is None:return d,h,None,None
        try:return d,h,s,parse(r,False)
        except Exception as e:return d,h,None,None
    t=dt.datetime.strptime(d+h,'%Y%m%d%H%M')
    for k in range(4):  # si falta el corte, el anterior: nunca uno posterior
        s=(t-dt.timedelta(minutes=15*k)).strftime('%Y%m%d%H%M%S');r=get(f'gdeltv2/{s}.gkg.csv.zip')
        if r is None:continue
        try:return d,h,s,parse(r,True)
        except Exception:continue
    return d,h,None,None
def dias(a,b):
    d=dt.date.fromisoformat(a);e=dt.date.fromisoformat(b)
    while d<=e:yield d.strftime('%Y%m%d');d+=dt.timedelta(1)
if __name__=='__main__':
    a,b,m,out=sys.argv[1:5];J=[(d,h) for d in dias(a,b) for h in ([None] if m=='v1' else ['1345','2045'])]
    done=set()
    try:done={tuple(json.loads(l)[:2]) for l in open(out)}
    except FileNotFoundError:pass
    J=[j for j in J if j not in done]
    with ProcessPoolExecutor(int(sys.argv[5])) as P,open(out,'a') as f:
        for i,r in enumerate(P.map(job,J,chunksize=4)):
            f.write(json.dumps(r,separators=(',',':'))+'\n')
            if i%200==0:f.flush()
