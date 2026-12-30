"""Orígenes y bloques de entrada. Los orígenes son los mismos que usan las redes congeladas."""
from base import *;import detectores as det
sys.path.insert(0,str(W/'gorig'));import train as orig
CF=json.load(open(AQUI/'config.json'))
def baraja(lp,seed,b=20):
    r=np.diff(lp);g=np.random.default_rng(seed);n=len(r);ix=np.concatenate([np.arange(s,min(s+b,n)) for s in g.permutation(np.arange(0,n,b))]);return np.r_[lp[0],lp[0]+np.cumsum(r[ix])]
def estad(lp,i):
    o=[];r=np.diff(lp[max(0,i-60):i+1]);sg=max(r.std(),3e-4)
    for L in(10,20,60):
        w=lp[i-L+1:i+1];a,b=w.max(),w.min();x=np.arange(L)-(L-1)/2;m=(x@w)/(x@x);e=w-w.mean();o+=[(lp[i]-b)/max(a-b,1e-6),(a-b)/(sg*L**.5),m*L**.5/sg,1-((e-m*x)**2).sum()/max((e**2).sum(),1e-12)]
    return o
def _csv(n,c):
    R=[]
    for y in('2003','2025'):
        for r in csv.DictReader(open(W/f'fred/{n}_{y}.csv')):
            k,v=(r['TIME_PERIOD'],r['OBS_VALUE']) if 'TIME_PERIOD' in r else (r['observation_date'],r[c])
            if v not in('','.','NaN'):assert not '2022'<=k<'2025';R.append((k,float(v)))
    R.sort();return [a for a,_ in R],np.array([b for _,b in R])
def mercado(ds):
    """20 entradas: nivel y cambios a 1, 5 y 20 observaciones de VIX, 2 años, 10 años, curva y EUR/USD, con su retraso; 0 si faltan"""
    import bisect;S={k:(_csv(n,n),l) for k,n,l in(('vix','VIXCLS',1),('y2','DGS2',2),('y10','DGS10',2),('eur','EURUSD',1))};o=np.zeros((len(ds),20))
    for i,d in enumerate(ds):
        z={}
        for k,((D,V),l) in S.items():
            q=str(dt.date.fromisoformat(d)-dt.timedelta(l));j=bisect.bisect_right(D,q)-1;z[k]=[V[j-a] if j-a>=0 and D[j-a][:4]>=('2003' if d<'2022' else '2025') else np.nan for a in(0,1,5,20)]
        z['curva']=[a-b for a,b in zip(z['y10'],z['y2'])];x=[]
        for k in('vix','eur','y2','y10','curva'):v=z[k];x+=[v[0],v[0]-v[1],v[0]-v[2],v[0]-v[3]]
        o[i]=np.nan_to_num(x)
    return o
def construye():
    P=panel();orig.P=W/'gorig';R=orig.load();pat={};pla={s:{} for s in(1,2,3)};mot={};mk={}
    for k,(d,lp) in P.items():
        m,X=det.recorre(lp,CF);mot[k]=m;pat[k]=np.array(X);mk[k]=mercado(d)
        for s in pla:pla[s][k]=np.array(det.recorre(baraja(lp,1000*s+k[1]),CF)[1])
    pos={k:{a:i for i,a in enumerate(d)} for k,(d,_) in P.items()};F=dict(split=[],f=[],D=[],i=[],per=[],sc=[],P=[],pat=[],est=[],mk=[],pla1=[],pla2=[],pla3=[],Y=[])
    for sp,f,date,end,base,sc,seq,y in R:
        k=('C' if sp=='real' else 'L',f);i=pos[k][str(date)];assert sp==tramo(k[0],P[k][0],i);lp=P[k][1]
        for a,b in(('split',sp),('f',f),('D',str(date)),('i',i),('per',k[0]),('sc',sc),('P',np.r_[np.eye(4)[f],seq[-1],seq[-4:].mean(0),seq[-12:].mean(0),seq.mean(0)]),('pat',pat[k][i]),('est',estad(lp,i)),('mk',mk[k][i]),('pla1',pla[1][k][i]),('pla2',pla[2][k][i]),('pla3',pla[3][k][i]),('Y',y[:5])):F[a].append(b)
    return {a:np.array(b) for a,b in F.items()},mot,P
if __name__=='__main__':
    F,_,_=construye();np.savez_compressed(W/'np_filas.npz',**F);print({s:int((F['split']==s).sum()) for s in('train','valid','historical','real')},'último origen',max(F['D']),'2022-24:',int(sum('2022'<=x<'2025' for x in F['D'])))
