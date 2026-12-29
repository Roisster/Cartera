"""Reacción antes y después de los choques de noticias, 1–5 sesiones. Descriptivo."""
import sys;sys.path.insert(0,'/tmp/w/ctx');import numpy as np,json,datos as d
rng=np.random.default_rng(7);FN=['World','Emergentes','Small-Cap','Global Bond'];E=d.eventos();R=[];n_t=0
pr=[]
for f in range(4):
    for g,tr in enumerate(d.fondos()[f]):
        ds=[a for a,_ in tr if a>='2013-04-01'];lp=np.array([b for a,b in tr if a>='2013-04-01']);X=d.bloqueN(ds,'B',f);n=len(ds);prog=np.array([any(x in E[k] for k in d.EV) for x in ds]);pr.append((f,ds,lp,X,prog))
def ventana(lp,h):n=len(lp);o=np.full(n,np.nan);(o.__setitem__(slice(0,n-h),lp[h:]-lp[:-h]) if h>0 else o.__setitem__(slice(-h,n),lp[-h:]-lp[:h]));return 100*o
OUT=[]
for f in range(4):
    q=[p for p in pr if p[0]==f]
    for j in list(range(9))+[9]:
        for sent in('intensidad','tono negativo'):
            for h in(-5,-1,1,3,5):
                y=[];s=[];pg=[]
                for _,ds,lp,X,prog in q:
                    o=ventana(lp,h);z=(X[:,j]>2.5 if j<9 else X[:,21]>2.5) if sent=='intensidad' else (X[:,9+j]<-2.5);k=np.isfinite(o)&(X[:,22]>0);y.append(o[k]);s.append(z[k]);pg.append(prog[k])
                y,s,pg=map(np.concatenate,(y,s,pg));
                if s.sum()<15:continue
                y=y-y.mean();v=y[s].mean();b=20;N=len(y);B=[]
                for _ in range(1500):
                    a=(rng.integers(0,N,(N+b-1)//b)[:,None]+np.arange(b)).ravel()[:N]%N;m=s[a];B.append(y[a][m].mean()-y[a][~m].mean() if m.any() else 0)
                se=np.std(B);OUT.append(dict(fondo=FN[f],tema=(d.TEMAS+['choque sin anuncio / tono económico'])[j],tipo=sent,h=h,n=int(s.sum()),prog=int((s&pg).sum()),efecto=round(float(y[s].mean()-y[~s].mean()),3),t=round(float((y[s].mean()-y[~s].mean())/se),2),ef_prog=round(float(y[s&pg].mean()),3) if (s&pg).sum()>9 else None,ef_no=round(float(y[s&~pg].mean()),3) if (s&~pg).sum()>9 else None))
json.dump(OUT,open('/tmp/w/ctx/sucesos.json','w'),ensure_ascii=False,indent=0)
for lado,c in(('ANTES',lambda h:h<0),('DESPUÉS',lambda h:h>0)):
    o=[x for x in OUT if c(x['h'])];t=np.array([abs(x['t']) for x in o]);print(lado,'pruebas',len(o),'|t|>1.96:',(t>1.96).sum(),'esperadas por azar %.0f'%(.05*len(o)),'|t|>3.5:',(t>3.5).sum())
    for x in sorted(o,key=lambda x:-abs(x['t']))[:9]:print('  ',x)
