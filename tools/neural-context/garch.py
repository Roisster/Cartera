"""Contraste de VOL-01 (ChatGPT): EWMA 0,94 y GARCH(1,1) ajustado solo con 2004–2014. No se entrena ninguna red."""
import calib_base as c,numpy as np
from scipy.optimize import minimize
import datos
r5=c.r5;QQ=c.QQ;G={};PG=[];QG=np.zeros((4,5,3))
for f,tr in enumerate(datos.fondos()):
    Z=[];par=None
    for s in tr:
        d=[a for a,_ in s];lp=np.array([b for _,b in s]);r=100*np.diff(lp,prepend=lp[0])
        if par is None:
            w=np.array([i for i in range(1,len(d)) if '2004'<=d[i]<'2015-01-01']);x=r[w];mu=x.mean();e=x-mu;v0=e.var()
            def var(p,e,v0):
                o,a,b=p;h=np.empty(len(e)+1);h[0]=v0
                for i in range(len(e)):h[i+1]=o+a*e[i]**2+b*h[i]
                return h
            def nll(t):
                a=.3/(1+np.exp(-t[0]));b=(1-a)*.9999/(1+np.exp(-t[1]));o=np.exp(t[2]);h=var((o,a,b),e,v0)[:-1];return .5*(np.log(h)+e*e/h).mean()
            t=min((minimize(nll,x0,method='Nelder-Mead',options=dict(maxiter=600,xatol=1e-4,fatol=1e-8)) for x0 in([-1,2.5,np.log(v0*.02)],[-2,3,np.log(v0*.01)])),key=lambda q:q.fun).x
            a=.3/(1+np.exp(-t[0]));par=(np.exp(t[2]),a,(1-a)*.9999/(1+np.exp(-t[1])));print(c.FN[f],'ω α β',np.round(par,4))
        h=var(par,r[1:]-mu,v0)      # h[i] = varianza prevista en la sesión i para la i+1
        if len(PG)==f:PG.append(dict(zip(('omega','alfa','beta','mu','v0'),map(float,(*par,mu,v0)))))
        o,a,b=par;p=a+b;lr=o/(1-p)
        for i,q in enumerate(d):
            k=np.arange(5);G[f,q]=np.sqrt(np.cumsum(lr+(h[i]-lr)*p**k))/100
        Z+=[(lp[i+1:i+6]-lp[i])/G[f,d[i]] for i in range(83,len(d)-5) if d[i]>='2004' and d[i+5]<'2015-01-01']
    QG[f]=np.quantile(np.stack(Z),QQ,axis=0).T
for nom,s in(('2018–21','historical'),('2025–26','real')):
    g=np.load(f'/tmp/w/gpt3/neural-context/pro-model/q_{s}.npz');f=g['f'];D=g['D'].astype(str);sc=g['sc'][:,None]*r5;Y=g['Y']*sc;W=c.pesos(D)
    P={'precio':g['precio']*sc[...,None],'EWMA':c.QE[f]*(np.array([c.EW[a,b] for a,b in zip(f,D)])[:,None]*r5)[...,None],'GARCH':QG[f]*np.stack([G[a,b] for a,b in zip(f,D)])[...,None]}
    ql={k:(lambda z:np.log((100*z)**2)+(Y/z)**2)((q[...,2]-q[...,0])/2.563) for k,q in P.items()};pin={k:np.maximum(QQ*(e:=100*(Y[...,None]-q)),(QQ-1)*e).mean(2) for k,q in P.items()}
    print(nom,{k:(round(ql[k].mean(),5),round(pin[k].mean(),5),round(float(((Y>=P[k][...,0])&(Y<=P[k][...,2])).mean()),4)) for k in P})
    for k in('EWMA','GARCH'):print('  precio −',k,'QLIKE',c.ic(W,ql['precio']-ql[k]),'pinball',c.ic(W,pin['precio']-pin[k]))
# exporta los modelos congelados del registro; no entrena redes
import json,sys
if len(sys.argv)>1:
    g=json.load(open('/tmp/w/gpt3/neural-context/pro-model/models.json'))['variants']['precio'];t=json.load(open('/tmp/w/orig/model.json'));a=np.load('/tmp/w/gpt3/neural-context/pro-model/q_real.npz');red=lambda x:np.round(np.asarray(x,float),9).tolist()
    M=dict(origen=dict(precio='ChatGPT, configuración «precio», 3 semillas, entrenada 2004–2014 y parada con 2015–2017',red01='XP-NEURAL-TFT-01 publicada, primeras 5 de 15 sesiones',ewma='λ 0,94 y cuantiles 2004–2014',garch='GARCH(1,1) y cuantiles 2004–2014',tipica='cuantiles 2004–2014 por volatilidad de 20 sesiones'),
      precio=dict(mean=g['mean'],std=g['std'],miembros=[m['weights'] for m in g['members']]),red01=dict(mean=t['mean'],std=t['std'],weights=t['weights']),ewma={'lambda':.94,'q':red(c.QE)},garch=dict(p=PG,q=red(QG)),tipica=[red(a['tip'][np.argmax(a['f']==f)]) for f in range(4)])
    json.dump(M,open(sys.argv[1],'w'),ensure_ascii=False,separators=(',',':'))
