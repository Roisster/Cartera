"""Causalidad de TODAS las entradas. python causal.py CORTE FECHA [v1]
Se cortan los datos en origen (VL, mercado, crédito, ediciones macro con su cierre, incertidumbre de prensa, noticias y Fed), como si el resto no existiera,
se rehacen las filas y se comparan con las del archivo completo: 24 pasos, calendario futuro y volatilidad, en los cuatro fondos.
Con «v1» comprueba el programa anterior: debe FALLAR en el calendario futuro (control de que la prueba detecta la fuga)."""
import sys;sys.path.insert(0,'/tmp/w/ctx/v1' if 'v1' in sys.argv else '/tmp/w/ctx');import numpy as np,datos as d
corte,X=sys.argv[1:3];b=corte=='B';Xc=X if b else d.mas(X,-1);v1='v1' in sys.argv;Z=np.load(f"/tmp/w/ctx/{'v1/' if v1 else ''}filas_{corte}.npz");Zf,ZN,ZD=Z['f'],Z['Nn'],Z['D'];ZX,ZF,ZS=Z['X'],Z['fut'],Z['sc']
F0=d.fondos();ME=d.mercado();dia={'y10':1,'y2':1};lim=lambda k:d.mas(Xc,-dia.get(k,0));d.mercado=lambda:{k:(a[a<=lim(k)],v[a<=lim(k)]) for k,(a,v) in ME.items()}
f0=d.fred;lb=d.mas(Xc,-1);d.fred=lambda s:(lambda a,v:(a[a<=lb],v[a<=lb]))(*f0(s))
v0=d.vint
def corta(s):l=d.mas(Xc,-1) if s=='USEPUINDXD' and not v1 else Xc;return [(o,v,a,z if z<l else '9999') for o,v,a,z in v0(s) if a<=l]
d.vint=corta;d.FOMC=[q for q in d.FOMC if q<=Xc]
o,_=d.lotes();h=[x for x in o if (x[0]<=Xc.replace('-','')+'205959' if x[1] else x[0]<=d.mas(Xc,-1).replace('-','')+'235959')];d.lotes=lambda:(h,[x[0] for x in h])
for q in(d.macros,d.epu,d.eventos,d.cal):q.cache_clear()
G=dict.fromkeys(('precio','calendario','mercado y macro','noticias','futuro civil','futuro anuncios','volatilidad'),0.);n=0;ult=[]
for f in range(4):
    for g,tr in enumerate(F0[f]):
        ds=[a for a,_ in tr if a<=X];
        if len(ds)<90 or tr[-1][0]<X:continue
        lp=np.array([v for a,v in tr if a<=X]);w=np.where((Zf==f)&(ZN<=X)&(ZN>=ds[0]))[0][-260:]
        if b:lp[-1]=np.nan                       # el VL de N no se conoce al emitir
        if v1:
            P,sc=d.precio(lp);j0=next(i for i,q in enumerate(ds) if q>='2003-06-01') if g==0 else 0;M=np.zeros((len(ds),27));M[j0:]=d.bloqueM(ds[j0:],corte);N=np.zeros((len(ds),2*d.K+5));N[j0:]=d.bloqueN(ds[j0:],corte,f);z=(P,sc,np.array([d.calpaso(q) for q in ds],float),M,N)
            def fila(z,ds,i,c):P,sc,C,M,N=z;e=int(b);a=np.arange(i+e-23,i+e+1);return np.concatenate([P[a-e],C[a],M[a],N[a]],1).astype(np.float32),np.array([d.cal(str(x)) for x in d.siguientes(ds[i+e])],np.float32),sc[i]
        else:z=d.tramo(ds,lp,corte,f,g);fila=d.fila
        pos={q:i for i,q in enumerate(ds)}
        for r in w:
            x,u,s=fila(z,ds,pos[str(ZD[r])],corte);assert np.isfinite(x).all();q=np.abs(x-ZX[r]);n+=1
            for k,m in(('precio',q[:,:16]),('calendario',q[:,16:33]),('mercado y macro',q[:,33:60]),('noticias',q[:,60:]),('futuro civil',np.abs(u-ZF[r])[:,:8]),('futuro anuncios',np.abs(u-ZF[r])[:,8:]),('volatilidad',abs(s-ZS[r]))):G[k]=max(G[k],float(np.max(m,initial=0)))
        ult.append(str(ZN[w[-1]]))
mal={k:round(v,4) for k,v in G.items() if v>1e-6};print('v1' if v1 else 'corregido',corte,X,'filas',n,'últimas emisiones',sorted(set(ult)),'PASA' if not mal else 'FALLA '+str(mal),flush=True)
if v1:sys.exit(0 if mal else 1)
sys.exit(1 if mal or not n else 0)
