"""Prueba de causalidad: recorta TODAS las fuentes en una fecha y exige que las filas emitidas hasta ese momento no cambien."""
import sys;sys.path.insert(0,'/tmp/w/ctx');import numpy as np,datos as d
corte=sys.argv[1];X='2019-06-12';ds=[q for q,_ in d.fondos()[1][0] if '2017-01-01'<=q<='2019-07-30'];i=ds.index(X)+1
M0,N0=d.bloqueM(ds,corte),d.bloqueN(ds,corte,1);Xc=X if corte=='B' else d.mas(X,-1)
ME=d.mercado();lim={k:(d.mas(X,-1) if k in('y10','y2') else X) if corte=='B' else d.mas(X,-2 if k in('y10','y2') else -1) for k in ME}
d.mercado=lambda:{k:(a[a<=lim[k]],b[a<=lim[k]]) for k,(a,b) in ME.items()}
f0=d.fred;lb=d.mas(X,-1 if corte=='B' else -2);d.fred=lambda s:(lambda a,b:(a[a<=lb],b[a<=lb]))(*f0(s))
v0=d.vint
def v1(s):return [(o,v,a,b if b<Xc else '9999') for o,v,a,b in v0(s) if a<=Xc]
d.vint=v1
for f in(d.macros,d.epu):f.cache_clear()
e0=d.eventos();d.eventos=lambda:e0          # el calendario de anuncios se conoce de antemano
o,t=d.lotes();c=Xc.replace('-','')+'205959';o=[x for x in o if x[0]<=c];d.lotes=lambda:(o,[x[0] for x in o])
ds1=ds[:i];M1,N1=d.bloqueM(ds1,corte),d.bloqueN(ds1,corte,1);print(corte,'filas',i,'mercado/macro',np.abs(M0[:i]-M1).max(),'noticias',np.abs(N0[:i]-N1).max());assert np.allclose(M0[:i],M1) and np.allclose(N0[:i],N1)
