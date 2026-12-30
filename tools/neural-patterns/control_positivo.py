"""Si tras una rotura reciente hubiera de verdad un movimiento de β·σ5, ¿lo vería la red? Se añade a Y en todos los periodos y se reentrenan A y B."""
from red import *;import evalua_ic as ev
F=dict(np.load(W/'np_filas.npz'));z=F['pat'].reshape(-1,5,8)[:,:,5];k=np.abs(z).argmax(1);e=z[np.arange(len(z)),k];e=np.where(np.abs(e)>=np.exp(-1),np.sign(e),0);T=(np.arange(1,6)/5)**.5
for b in map(float,sys.argv[1].split(',')):
    Y=(F['Y']+b*e[:,None]*T).astype(np.float32);R={}
    for v in 'AB':
        X=entradas(F,v);R[v]=np.mean([entrena(X,Y,F['split'],s)[1] for s in SEEDS],0)
    for s in('historical','real'):
        m=F['split']==s;y=(Y*F['sc'][:,None]*R5)[m];p={v:np.maximum(Q*(q:=100*(y[...,None]-R[v][m]*(F['sc'][:,None]*R5)[m][...,None])),(Q-1)*q).mean(2) for v in 'AB'};print('β',b,s,'origenes con efecto %.2f'%(e[m]!=0).mean(),'B−A',ev.ic(ev.pesos(F['D'][m]),p['B']-p['A'])[:3],flush=True)
