"""Frecuencias reales frente a 200 series con los mismos rendimientos barajados (panel L, 2004–2021)"""
from base import *;import detectores as det;from multiprocessing import Pool
CF=json.load(open(AQUI/'config.json'));P=panel()
SIN='sin' in sys.argv
def nacida(o,lp):
    """ya estaba 0,5 σ fuera de su línea el día que se completó"""
    t=o['t_nace'];sg=max(np.std(np.diff(lp[t-60:t+1])),3e-4);return lp[t]>det.en(o['sup'],t)+.5*sg or lp[t]<det.en(o['inf'],t)-.5*sg
def cuenta(lp,d):
    m,_=det.recorre(lp,CF,False);o={}
    for f in det.FAM:
        A=[x for x in m.todas if x['fam']==f and d[x['t_nace']]>='2004' and x['estado']!='sustituida' and not(SIN and nacida(x,lp))];c=[x for x in A if 't_confirmada' in x];o[f]=[len(A),len(c),sum('t_falsa' in x for x in c),len([x for x in A if x['estado']=='invalidada'])]
    return o
def una(s):
    T={f:np.zeros(4) for f in det.FAM}
    for f in range(4):
        d,lp=P['L',f];r=np.diff(lp);x=lp if s<0 else np.r_[lp[0],lp[0]+np.cumsum(np.random.default_rng([s,f]).permutation(r))]
        for k,v in cuenta(x,d).items():T[k]+=v
    return {k:[v[0],v[1]/max(v[0],1),v[2]/max(v[1],1)] for k,v in T.items()}
if __name__=='__main__':
    with Pool(4) as p:R=p.map(una,range(-1,200),chunksize=5)
    o={}
    for f in det.FAM:
        A=np.array([r[f] for r in R[1:]]);x=R[0][f];o[f]={n:dict(real=round(float(x[i]),3),azar=round(float(A[:,i].mean()),3),ic=np.quantile(A[:,i],[.025,.975]).round(3).tolist()) for i,n in enumerate(('figuras','se confirman','roturas falsas'))};print(f,o[f])
    json.dump(o,open(W/f"np_out/frecuencias{'_sin' if SIN else ''}.json",'w'),ensure_ascii=False,indent=1)
