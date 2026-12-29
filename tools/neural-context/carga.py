import numpy as np,json,gzip,csv,glob,pathlib
P=pathlib.Path('/tmp/w')
def corta(d,v):
    """2022-2024 fuera"""
    d=np.array(d);v=np.array(v,float);k=(d<'2022-01-01')|(d>='2025-01-01');return d[k],v[k]
def fred(s):
    r=[x for x in csv.reader(open(P/f'fred/{s}.csv'))][1:];r=[x for x in r if x[1] not in('','.')];return corta([x[0] for x in r],[x[1] for x in r])
def ecb(c):
    r=list(csv.DictReader(open(P/f'x33/d/ecb_{c}.csv')));r=[x for x in r if x['OBS_VALUE'] not in('','NaN')];return corta([x['TIME_PERIOD'] for x in r],[x['OBS_VALUE'] for x in r])
def usa():
    """Bolsa de EE. UU.: French hasta el inicio de SP500 en FRED, S&P 500 después"""
    f=glob.glob(str(P/'x33/d/ff/*'))[0];D=[];R=[]
    for l in open(f,encoding='latin1'):
        a=[q.strip() for q in l.split(',')]
        if len(a)>=5 and len(a[0])==8 and a[0].isdigit():D.append(f'{a[0][:4]}-{a[0][4:6]}-{a[0][6:]}');R.append(float(a[1])+float(a[4]))
    d,v=fred('SP500');l=np.cumsum(np.log1p(np.array(R)/100));D=np.array(D);k=D<=d[0];i=l[k][-1]
    return np.r_[D[k],d[1:]],np.r_[l[k],i+np.log(v[1:]/v[0])]
def mercado():
    m={'usa':usa()}
    for k,s in(('nasdaq','NASDAQCOM'),('nikkei','NIKKEI225'),('vix','VIXCLS')):
        d,v=fred(s);m[k]=(d,np.log(v))
    for k,s in(('y10','DGS10'),('y2','DGS2')):
        d,v=fred(s);m[k]=(d,v)
    for c in('USD','JPY','KRW','GBP'):
        d,v=ecb(c);m['eur'+c.lower()]=(d,-np.log(v))
    return m
MK=['usa','nasdaq','nikkei','vix','y10','y2','eurusd','eurjpy','eurkrw','eurgbp']
def panel():
    p=json.load(gzip.open(P/'x31/panel.json.gz'));return {q:[(np.array([a for a,_ in s]),np.log([b for _,b in s])) for s in p[q]['series']] for q in 'LC'}
def nivel(m,k,d):
    D,v=m[k];return v[np.maximum(np.searchsorted(D,d,side='right')-1,0)]
