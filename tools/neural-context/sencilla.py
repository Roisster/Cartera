"""Añadido DESPUÉS de ver resultados: ¿supera la red a algo sencillo (regresión para el VL de N + tendencia fija)?"""
import ev,numpy as np
for nom,ks in(('2018–2021',['2018','2019','2020','2021']),('2025–2026',['real'])):
    A=ev.bloque('B',ks,'largo',['O','O+M','TODOS'],[1,2,3,4,5]);C=ev.bloque('B',ks,'corto',['TODOS-N','TODOS'],[1,2,3,4,5]);assert (A['D']==C['D']).all()
    y=A['y'];m=A['lin'][:,:1]+A['dr'];e=lambda p:100*np.abs(y[:,1:]-p);s=e(m);n=np.full(len(y),5.);print(nom,'sencilla',round(s.mean(),4))
    for k,R in(('O+M',A),('TODOS',A),('TODOS-N',C),('TODOS',C)):
        q=e(R['q_'+k][:,1:,1]);print('  ',k,round(q.mean(),4),'la red gana a la sencilla',ev.boot(A['D'],[(s-q).sum(1)],[n])[0])
    post=y[:,1:]-y[:,:1]
    for f in(0,2):
        w=A['f']==f;a=100*np.abs(post-C['p_TODOS-N'])[w,1];b=100*np.abs(post-C['dr'])[w,1];print('   casilla',ev.FN[f],'N+2, solo movimiento: red',round(a.mean(),4),'tendencia',round(b.mean(),4),ev.boot(A['D'][w],[b-a],[np.ones(w.sum())])[0],'| precio: red',round(e(C['q_TODOS-N'][:,1:,1])[w,1].mean(),4),'sencilla',round(s[w,1].mean(),4))
