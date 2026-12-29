"""Error al estimar el VL de N (ya cerrado, sin publicar), por fondo."""
import ev,red,numpy as np
for nom,ks in(('2018–2021',['2018','2019','2020','2021']),('2025–2026',['real'])):
    R=ev.bloque('B',ks,'largo',['O','O+M','TODOS'],[1,2,3,4,5]);y=R['y'][:,0]
    for f in range(4):
        w=R['f']==f;e=lambda p:100*np.abs(y-p)[w];b=e(0*y);o=np.ones(w.sum())
        print(nom,ev.FN[f],w.sum(),'repetir %.3f'%b.mean(),{k:(round(e(p).mean(),3),ev.boot(R['D'][w],[b-e(p)],[o])[0]) for k,p in(('O+M',R['q_O+M'][:,0,1]),('TODOS',R['q_TODOS'][:,0,1]),('lineal',R['lin'][:,0]))},'dirección lineal %.3f'%(((R['lin'][:,0]>0)==(y>0))[w].mean()))
