"""Añadido después del sello, descriptivo: (1) todas las figuras juntas, para ganar potencia; (2) cuánto de un efecto artificial de las roturas lee ya la red A sin figuras."""
import contextlib,io
with contextlib.redirect_stdout(io.StringIO()):from reaccion import *
from red import entrena,entradas,SEEDS
import evalua_ic as ev
for suc in('incompleta','confirmada','falsa'):
    for g in per:
        E=[e for e in EV if e['g']==g and e['suc']==suc];x=np.array([e['gem'][4] for e in E]);q,a,b,p=boot(np.array([e['D'] for e in E]),x,np.unique(F['D'][gr==g]));print(suc,g,'n',len(E),'a 5 sesiones, frente a gemelos: %.3f σ (IC %.3f a %.3f) p %.2f, a favor %.1f %%'%(q,a,b,p,100*(x>0).mean()))
z=F['pat'].reshape(-1,5,8)[:,:,5];k=np.abs(z).argmax(1);e=z[np.arange(len(z)),k];e=np.where(np.abs(e)>=np.exp(-1),np.sign(e),0);T=(np.arange(1,6)/5)**.5;Yb=(F['Y']+e[:,None]*T).astype(np.float32);q={v:np.mean([entrena(entradas(F,v),Yb,F['split'],s)[1] for s in SEEDS],0) for v in 'AB'}
for s in('historical','real'):
    m=(F['split']==s)&(e!=0);print('β 1,',s,': parte del efecto que recoge la mediana a 5 sesiones ->',{v:round(float((q[v][m,4,1]*e[m]).mean()),2) for v in 'AB'})
