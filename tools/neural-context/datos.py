"""X36: une VL y contexto por fecha de DISPONIBILIDAD. 2022–2024 no se lee.
Corregido el 29/12/2026 (hallazgo de ChatGPT): los anuncios FUTUROS se sacaban de sus fechas efectivas en ALFRED; ya no entran.
No hay calendario oficial archivado por fecha: de las cinco sesiones previstas solo se da el calendario civil.
Anuncios: solo los ya publicados hasta `hasta` (N en el corte B, D−1 en el corte A)."""
import json,csv,io,zipfile,glob,datetime as dt,numpy as np,sys,pathlib,functools
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from carga import mercado,fred
from fomc import FOMC
import serie
W=pathlib.Path('/tmp/w');T=24;D1=dt.timedelta(1);F_=dt.date.fromisoformat
def mas(d,n):return str(F_(d)+dt.timedelta(n))
def fondos():
    o=[]
    for s in serie.series():
        o.append([[(d,v) for d,v in s if d<'2022-01-01'],[(d,v) for d,v in s if d>='2025-01-01']])
    return o
def asof(k,D,V,d,lag=0,viejo=12):
    """último valor con fecha <= d-lag; nan si es demasiado antiguo"""
    q=mas(d,-lag);i=np.searchsorted(D,q,side='right')-1
    return V[i] if i>=0 and (F_(q)-F_(str(D[i]))).days<=viejo else np.nan
# ---------- macro ALFRED
def vint(s):
    r=[]
    for z in sorted(glob.glob(str(W/f'alz/{s}*.zip'))):
        with zipfile.ZipFile(z) as f:
            n=[x for x in f.namelist() if x.endswith('period.csv')][0];r+=[(a[0],float(a[1]),a[2],a[3] or '9999') for a in list(csv.reader(io.TextIOWrapper(f.open(n))))[1:] if a[1] not in('','.')]
    return r
class Macro:
    def __init__(s,k):
        s.r=vint(k);s.pub=sorted({a[2] for a in s.r});s.c={}
        p={}
        for o,v,a,b in sorted(s.r,key=lambda x:x[2]):p.setdefault(o,a)
        ini=s.pub[0] if s.pub else '';s.primera={}  # día de publicación -> periodo que se publica por primera vez
        for o,a in p.items():
            if a>ini:s.primera[a]=max(o,s.primera.get(a,''))
    def vista(s,d):
        i=np.searchsorted(s.pub,d,side='right')-1
        if i<0:return None
        k=s.pub[i]
        if k not in s.c:
            m={}
            for o,v,a,b in s.r:
                if a<=k<=b:m[o]=v
            s.c[k]=[m[o] for o in sorted(m)]
        return s.c[k]
def novedad(m,d,f):
    """primera cifra publicada en d frente a las 12 anteriores de la MISMA edición; 0 si ese día no hay dato"""
    if d not in m.primera:return 0.
    v=m.vista(d);
    if v is None or len(v)<15:return 0.
    x=f(np.array(v[-14:]));return float(np.clip((x[-1]-x[-13:-1].mean())/max(x[-13:-1].std(),1e-6),-5,5))
dl=lambda v:np.diff(np.log(v));df=lambda v:np.diff(v)
MS={'CPIAUCSL':('inf',dl,1),'CPILFESL':('inf',dl,1),'PCEPILFE':('inf',dl,1),'PAYEMS':('act',df,1),'INDPRO':('act',dl,1),'RSAFS':('act',dl,1),'UNRATE':('lab',df,-1),'ICSA':('lab',dl,-1),'CP0000EZ19M086NEST':('eur',dl,1)}
@functools.cache
def macros():return {k:Macro(k) for k in MS}
@functools.cache
def eventos():
    M=macros();G=Macro('GDPC1');e={'fomc':set(FOMC),'ipc':set(M['CPIAUCSL'].primera),'empleo':set(M['PAYEMS'].primera),'pib_pce':set(M['PCEPILFE'].primera)|set(G.primera),'ventas':set(M['RSAFS'].primera)}
    return e
EV=['fomc','ipc','empleo','pib_pce','ventas']
# ---------- calendario
def pascua(y):
    a=y%19;b,c=divmod(y,100);d,e=divmod(b,4);f=(b+8)//25;g=(b-f+1)//3;h=(19*a+b-d-g+15)%30;i,k=divmod(c,4);l=(32+2*e+2*i-h-k)%7;m=(a+11*h+22*l)//451;return dt.date(y,(h+l-7*m+114)//31,(h+l-7*m+114)%31+1)
@functools.cache
def fest(y):
    p=pascua(y);n=lambda m,w,k:dt.date(y,m,1)+dt.timedelta((w-dt.date(y,m,1).weekday())%7+7*(k-1));ult=dt.date(y,5,31)-dt.timedelta(dt.date(y,5,31).weekday())
    comun={dt.date(y,1,1),dt.date(y,12,25),p-dt.timedelta(2)};usa={n(1,0,3),n(2,0,3),ult,dt.date(y,7,4),n(9,0,1),n(11,3,4)}|({dt.date(y,6,19)} if y>2021 else set());eu={p+D1,dt.date(y,5,1),dt.date(y,12,26)}
    return comun,comun|usa|eu
habil=lambda d:d.weekday()<5 and d not in fest(d.year)[0]
def siguientes(d,n=5):
    r=[];x=F_(d)
    while len(r)<n:
        x+=D1
        if habil(x):r.append(x)
    return r
def posmes(x):
    k=lambda s:sum(habil(x+s*j*D1) for j in range(1,12) if (x+s*j*D1).month==x.month);return k(-1),k(1)
def anuncio(d,hasta):
    """¿hubo ese anuncio el día d? Nunca responde por una fecha posterior a `hasta`"""
    E=eventos();return [d<=hasta and d in E[k] for k in EV]
@functools.cache
def cal(d):
    """calendario civil: se calcula solo con la fecha"""
    x=F_(d);a,b=posmes(x);nav=x.month==12 and x.day>=20 or x.month==1 and x.day<=3
    return [x.weekday()==0,x.weekday()==4,a==0,a in(1,2),b==0,b in(1,2),nav,(x+D1 in fest((x+D1).year)[1]) or (x-D1 in fest((x-D1).year)[1])]
CN=['lunes','viernes','primer día mes','días 2-3 mes','último día mes','penúltimos mes','Navidad','junto a festivo']+EV
def calpaso(d,hasta):
    x=F_(d);w=2*np.pi*x.timetuple().tm_yday/365.25;a,b=posmes(x);return [float(v) for v in cal(d)+anuncio(d,hasta)]+[np.sin(w),np.cos(w),min(b,10)/10,x.month in(3,6,9,12) and b<3]
CNP=CN+['seno año','coseno año','días a fin de mes','fin de trimestre']
# ---------- mercado y macro
MN=['EE. UU.','Nasdaq','Nikkei','VIX','10 años','2 años','EUR/USD','EUR/JPY','EUR/KRW','EUR/GBP','Baa−10 años']
def bloqueM(ds,corte):
    m=mercado();d,v=fred('BAA10Y');m['baa']=(d,v);K=['usa','nasdaq','nikkei','vix','y10','y2','eurusd','eurjpy','eurkrw','eurgbp','baa'];b=corte=='B'
    lag={k:(0 if b else 1) for k in K};lag.update({k:(1 if b else 2) for k in('y10','y2','baa')})
    L=np.array([[asof(k,*m[k],x,lag[k]) for k in K] for x in ds])
    for j in range(L.shape[1]):k0=np.argmax(np.isfinite(L[:,j]));assert k0<8;L[:k0,j]=L[k0,j]   # arranque del tramo, lejos del primer origen (sesión 83)
    assert np.isfinite(L).all(),[(ds[a],K[b]) for a,b in np.argwhere(~np.isfinite(L))[:5]]
    G=np.diff(L,axis=0,prepend=L[:1]);n=len(ds);X=np.zeros((n,len(K)));Y=np.zeros((n,8));mm=macros();Z=np.zeros((n,8))
    for i in range(5,n):
        w=G[max(1,i-60):i];X[i]=G[i]/np.maximum(w.std(0),1e-4)
        q=lambda j,k:L[i,j]-L[max(0,i-k),j];h=L[max(0,i-250):i+1];z=lambda j:(L[i,j]-h[:,j].mean())/max(h[:,j].std(),1e-3)
        Y[i]=[L[i,3],q(3,5),z(3),L[i,4]-L[i,5],z(10),q(10,20),q(4,20),q(6,20)]
    ant={'inf':0,'act':1,'lab':2,'eur':3}
    for i in range(1,n):
        hasta=ds[i] if b else mas(ds[i],-1);desde=ds[i-1] if b else mas(ds[i-1],-1);x=F_(desde)+D1
        while str(x)<=hasta:
            for k,(g,f,s) in MS.items():
                u=s*novedad(mm[k],str(x),f)
                if abs(u)>abs(Z[i,ant[g]]):Z[i,ant[g]]=u
            x+=D1
        c,u,p=(mm[k].vista(hasta) for k in('CPILFESL','UNRATE','PAYEMS'))
        if c and len(c)>18:Z[i,4]=np.log(c[-1]/c[-13]);Z[i,5]=np.log(c[-1]/c[-4])*4-Z[i,4]
        if u and len(u)>18:Z[i,6]=u[-1]-min(u[-13:])
        if p and len(p)>18:Z[i,7]=(p[-1]-p[-4])/p[-4]*100
    return np.concatenate([X,Y,Z],1)
MNP=[k+' (día)' for k in MN]+['VIX nivel','VIX 5 días','VIX frente al año','curva 10−2','Baa−10 frente al año','Baa−10 a 20 días','10 años a 20 días','EUR/USD a 20 días','novedad inflación','novedad actividad','novedad empleo','novedad inflación euro','IPC subyacente anual','aceleración del IPC','paro desde mínimo','empleo 3 meses']
# ---------- noticias
TEMAS=['monetaria','bolsa','empresa','empleo','comercio','geopolítica','energía','deuda','salud'];K=len(TEMAS);REG=[1,2,1,0]
@functools.cache
def lotes():
    o=[]
    for f in('v1','v2a','v2b'):
        for l in open(W/f'nb/{f}.jsonl'):
            d,h,s,a=json.loads(l)
            if a and a['n'][0]>50:o.append((s.ljust(14,'0') if f!='v1' else s+'235959',f!='v1',np.array(a['n'],float),np.array(a['a'],float)))
    o.sort(key=lambda x:x[0]);return o,[x[0] for x in o]
@functools.cache
def epu():
    r=vint('USEPUINDXD');pub={}
    for o,v,a,b in r:
        if a not in pub or o>pub[a][0]:pub[a]=(o,v)
    k=sorted(pub);return k,[pub[a] for a in k]
def crudo(ds,corte):
    """suma por sesión: n[reg], a[tema+1,reg,3]"""
    o,t=lotes();b=corte=='B';R=[]
    for i,d in enumerate(ds):
        if i==0:R.append(None);continue
        def lim(x,v2):
            if v2:return (x if b else mas(x,-1)).replace('-','')+'205959'
            return mas(x,-1 if b else -2).replace('-','')+'235959'
        s=[]
        for v2 in(0,1):
            i0,i1=np.searchsorted(t,lim(ds[i-1],v2),side='right'),np.searchsorted(t,lim(d,v2),side='right');s.append([x for x in o[i0:i1] if x[1]==bool(v2)])
        x=s[1] or s[0];R.append((bool(s[1]),sum(q[2] for q in x),sum(q[3] for q in x)) if x else None)
    return R
def bloqueN(ds,corte,f):
    r=REG[f];C=crudo(ds,corte);n=len(ds);S=np.full((n,2*K+2),np.nan);v=np.zeros(n)
    for i,c in enumerate(C):
        if c:
            m,a=c[1][r],c[2][:,r];v[i]=1+c[0];S[i,:K]=np.log((a[:K,0]+.5)/(m+50));S[i,K:2*K+1]=np.where(a[:,0]>4,a[:,1]/np.maximum(a[:,0],1),np.nan);S[i,2*K+1]=a[K,2]/max(a[K,0],1)
    k,e=epu();ep=np.full(n,np.nan)
    for i,d in enumerate(ds):
        q=mas(d,-1 if corte=='B' else -2);j=np.searchsorted(k,q,side='right')-1
        if j>=0 and (F_(q)-F_(k[j])).days<=5:ep[i]=np.log(e[j][1]+10)
    S=np.c_[S,ep];X=np.zeros((n,2*K+5));cob=np.zeros(n)
    for i in range(30,n):
        if not v[i]:continue
        h=np.arange(max(0,i-60),i);h=h[v[h]==v[i]]     # mismo formato de archivo
        if len(h)<30:continue
        z=np.zeros(S.shape[1])
        for j in range(S.shape[1]):
            q=S[h,j];q=q[np.isfinite(q)]
            if len(q)>=20 and np.isfinite(S[i,j]):z[j]=np.clip((S[i,j]-q.mean())/max(q.std(),1e-3),-5,5)
        cob[i]=1;h1=ds[i] if corte=='B' else mas(ds[i],-1);pro=any(anuncio(ds[i],h1)+anuncio(ds[i-1],h1));X[i,:2*K+3]=z;m=z[:K].max();X[i,2*K+3]=m*(m>2.5)*(not pro);X[i,2*K+4]=1
    return X
NN=['intensidad '+x for x in TEMAS]+['tono '+x for x in TEMAS]+['tono económico','muy negativas','incertidumbre prensa','choque no programado','con noticias']
# ---------- precio
PN=['1 día','5 días','15 días','30 días','60 días','vol. 20','vol. 60','bajo el máximo 60','10 días','120 días','vol. 10','sobre el mínimo 60','frente a media 200','días desde máximo','régimen de vol.','régimen de tendencia']
def precio(lp):
    r=np.diff(lp,prepend=lp[0]);n=len(lp);X=np.zeros((n,16));sc=np.zeros(n);cs=np.r_[0,np.cumsum(lp)]
    for i in range(60,n):
        v=max(np.std(r[i-19:i+1]),.0005);sc[i]=v;w=lp[i-59:i+1];a=max(0,i-199);m200=(cs[i+1]-cs[a])/(i+1-a);m50=(cs[i+1]-cs[i-49])/50;j=max(0,i-120);s=lambda k:np.std(r[max(1,i-k+1):i+1])
        X[i]=[r[i]/v,(lp[i]-lp[i-5])/v/5**.5,(lp[i]-lp[i-15])/v/15**.5,(lp[i]-lp[i-30])/v/30**.5,(lp[i]-lp[i-60])/v/60**.5,np.log(v),np.log(max(s(60),.0005)),(lp[i]-w.max())/v,(lp[i]-lp[i-10])/v/10**.5,(lp[i]-lp[j])/v/(i-j)**.5,np.log(max(s(10),.0003)/v),(lp[i]-w.min())/v,(lp[i]-m200)/v/200**.5,(59-w.argmax())/60,np.log(v/max(s(120),.0005)),float(m50>m200)]
    return X,sc
def tramo(ds,lp,corte,f,g):
    """todas las entradas de un tramo; en el corte B el VL de la última fecha puede ser nan (aún no se conoce)"""
    P,sc=precio(lp);j0=next(i for i,d in enumerate(ds) if d>='2003-06-01') if g==0 else 0;ds2=ds[j0:]
    M=np.zeros((len(ds),27));M[j0:]=bloqueM(ds2,corte);N=np.zeros((len(ds),2*K+5));N[j0:]=bloqueN(ds2,corte,f)
    C=np.array([calpaso(d,d if corte=='B' else mas(d,-1)) for d in ds],float);return P,sc,C,M,N
def fila(z,ds,i,corte):
    """entradas de la emisión con último VL en ds[i]: 24 pasos y calendario civil de las 5 sesiones previstas"""
    P,sc,C,M,N=z;e=1 if corte=='B' else 0;a=np.arange(i+e-T+1,i+e+1)
    return np.concatenate([P[a-e],C[a],M[a],N[a]],1).astype(np.float32),np.array([cal(str(x)) for x in siguientes(ds[i+e])],np.float32),sc[i]
def construye(corte):
    R=[];H=5;e=1 if corte=='B' else 0
    for f,tr in enumerate(fondos()):
        for g,s in enumerate(tr):
            ds=[a for a,_ in s];lp=np.array([b for _,b in s]);z=tramo(ds,lp,corte,f,g)
            for i in range(83,len(ds)-H-1):
                if ds[i]<'2004-01-01':continue
                X,fut,sc=fila(z,ds,i,corte);y=lp[i+e:i+e+6]-lp[i]
                R.append((f,g,ds[i],ds[i+e],ds[i+e+5],sc,X,fut,y.astype(np.float32),lp[i+e]-lp[i+e-5]))
    np.savez(W/f'ctx/filas_{corte}.npz',f=[r[0] for r in R],g=[r[1] for r in R],D=[r[2] for r in R],Nn=[r[3] for r in R],fin=[r[4] for r in R],sc=[r[5] for r in R],X=np.stack([r[6] for r in R]),fut=np.stack([r[7] for r in R]),y=np.stack([r[8] for r in R]),prev=[r[9] for r in R])
    print(corte,len(R),R[0][2],R[-1][2],np.stack([r[6] for r in R[::50]]).shape)
if __name__=='__main__':construye(sys.argv[1])
