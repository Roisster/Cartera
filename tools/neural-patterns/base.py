"""Series y filas. Panel L (2001–2021) y C (2025–2026): el archivo no contiene 2022–2024 y se comprueba."""
import json,gzip,csv,os,sys,pathlib,datetime as dt,numpy as np
W=pathlib.Path(os.environ.get('NP_W','/tmp/w'));AQUI=pathlib.Path(__file__).parent;FN=['World','Emergentes','Small-Cap','Global Bond'];Q=np.array([.1,.5,.9]);R5=np.sqrt(np.arange(1,6))
def panel():
    p=json.load(gzip.open(W/'gorig/panel.json.gz'));o={}
    for k in 'LC':
        for f,s in enumerate(p[k]['series']):
            d=[a for a,_ in s];assert not any('2022'<=x<'2025' for x in d),'reserva';o[k,f]=(d,np.log([b for _,b in s]))
    return o
def siguiente(d):
    """primera fecha en que el VL de d puede conocerse: siguiente día laborable (a veces, uno o dos más)"""
    x=dt.date.fromisoformat(d)+dt.timedelta(1)
    while x.weekday()>4 or (x.month,x.day) in((1,1),(12,25)):x+=dt.timedelta(1)
    return x.isoformat()
def tramo(per,d,i,n=15):
    """mismo reparto y mismos orígenes que las redes congeladas"""
    e=d[i+n];a=d[i]
    if per=='C':return 'real'
    return 'train' if a>='2004' and e<='2014-12-31' else 'valid' if a>='2015' and e<='2017-12-31' else 'historical' if a>='2018' and e<='2021-12-31' else None
