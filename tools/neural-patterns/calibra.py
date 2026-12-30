"""Fija las escalas con 2004–2014 y SIN mirar ningún resultado posterior a una figura: K para que la distancia mediana entre giros
sea 5, 12 y 25 sesiones; QBOX = percentil 10 de la amplitud normalizada de 10, 20 y 40 sesiones. Escribe config.json."""
import json,numpy as np;from base import *;from detectores import Giros,CFG
P=panel();S=[]
for f in range(4):
    d,lp=P['L',f];r=np.diff(lp);sg=np.array([np.nan]*60+[max(r[i-60:i].std(),3e-4) for i in range(60,len(lp))]);k=np.array([x<'2015' for x in d]);S.append((np.array(d)[k],lp[k],sg[k]))
def med(k):
    L=[]
    for d,lp,sg in S:
        g=Giros(k);q=[]
        for t in range(60,len(lp)):
            x=g.paso(t,lp[t],sg[t])
            if x and d[x[1]]>='2004':q.append(x[1])
        L+=list(np.diff(q))
    return float(np.median(L))
G=np.arange(1,12.01,.25);M=[med(k) for k in G];K=[float(G[int(np.argmin([abs(m-o) for m in M]))]) for o in(5,12,25)];B=[]
for L in(10,20,40):B.append(round(float(np.quantile([(lp[t-L+1:t+1].max()-lp[t-L+1:t+1].min())/(sg[t]*L**.5) for d,lp,sg in S for t in range(100,len(lp)) if d[t]>='2004'],.10)),4))
json.dump({**CFG,'K':K,'QBOX':B},open(AQUI/'config.json','w'),indent=1);print('K',K,[M[list(G).index(k)] for k in K],'QBOX',B)
