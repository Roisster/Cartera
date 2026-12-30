"""Calibra el intervalo ANTES de tener datos: falsos «sigue» con ventaja real cero, dos miradas (250 y 500 fechas), 1 % y 4 %, una sola referencia (caso peor)."""
import sys;sys.path.insert(0,'/tmp/w/ctx');import numpy as np,calib_base as c
rng=np.random.default_rng(11);g=np.load('/tmp/w/gpt3/neural-context/pro-model/q_historical.npz');f=g['f'];D=g['D'].astype(str);sc=g['sc'][:,None]*c.r5;Y=g['Y']*sc;QQ=c.QQ
def pin(q):e=100*(Y[...,None]-q);return np.maximum(QQ*e,(QQ-1)*e).mean(2)[:,1:].mean(1)
d=pin(g['precio']*sc[...,None])-pin(c.QE[f]*(np.array([c.EW[a,b] for a,b in zip(f,D)])[:,None]*c.r5)[...,None]);u,ix=np.unique(D,return_inverse=True);real=np.bincount(ix,d)/np.bincount(ix);real-=real.mean();print('fechas',len(real),'desv',real.std().round(4))
def serie(t,n):
    if t=='real':i=(rng.integers(len(real))+np.arange(n))%len(real);return real[i]*rng.choice([-1,1])
    z=rng.standard_t(4,n+4)
    if t=='vol':
        h=np.zeros(n+4)
        for i in range(1,n+4):h[i]=.97*h[i-1]+.2*rng.normal()
        z=z*np.exp(h/2)
    return np.convolve(z,np.ones(5)/5,'valid')
def boot(x,b,B=1500):
    n=len(x);k=-(-n//b);cs=np.r_[0,np.cumsum(np.r_[x,x[:b]])];S=cs[np.arange(n)+b]-cs[np.arange(n)];s=rng.integers(0,n,(B,k));return S[s].sum(1)/(k*b)
def tb(x,b):  # t con varianza por bloques contiguos y grados de libertad bloques−1 (100/k bloques)
    k=len(x)//b;m=x[:k*b].reshape(k,b).mean(1);return m.mean()/(m.std(ddof=1)/k**.5),k-1
from scipy.stats import t as T
R=1500
for t in('ma','vol','real'):
    o={}
    for _ in range(R):
        x=serie(t,500)
        if t=='real':pass
        for b in(10,20,30):
            fa=False
            for n,a in((250,.01),(500,.04)):
                q=np.quantile(boot(x[:n],b),1-a/2);fa|=q<0
            o['boot',b]=o.get(('boot',b),0)+fa
        for b in(25,50):
            fa=False
            for n,a in((250,.01),(500,.04)):z,gl=tb(x[:n],b);fa|=z<T.ppf(a/2,gl)
            o['t',b]=o.get(('t',b),0)+fa
    print(t,'falsos «sigue» (objetivo ≤2,5 %):',{f'{k[0]}{k[1]}':f'{100*v/R:.1f}%' for k,v in o.items()},flush=True)
