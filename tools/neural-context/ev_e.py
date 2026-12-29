import ev,numpy as np,json
E=np.load('/tmp/w/ctx/filasE_B.npy')[:,-1];Z=ev.red.carga('B');OUT={}
for nom,ks in(('2018–2021',['2018','2019','2020','2021']),('2025–2026',['real'])):
    R=ev.bloque('B',ks,'largo',['O','O+E','O+M','O+M+E','TODOS','TODOS+E'],[1,2,3,4,5]);ix=np.concatenate([np.where(ev.red.partes(Z,k)[2])[0] for k in ks]);assert (Z['Nn'][ix]==R['D']).all();e=E[ix];y=R['y'];post=y[:,1:]-y[:,:1]
    rec=((e[:,3]>0)&(e[:,4]*14<=5))|((e[:,11]>0)&(e[:,12]*14<=5));fu=rec&((e[:,2]*(e[:,4]*14<=5)>.5)|(e[:,10]*(e[:,12]*14<=5)>.5))
    print('\n',nom,'filas',len(y),'con acontecimiento ≤5 días',int(rec.sum()),'de ellas con sorpresa >5 pb',int(fu.sum()))
    for a,b in(('O','O+E'),('O+M','O+M+E'),('TODOS','TODOS+E')):
        for t,w in(('todas',rec|True),('≤5 días',rec),('≤5 días y >5 pb',fu)):
            if w.sum()<30:continue
            n=np.full(w.sum(),5.);pr=lambda v:100*np.abs(y[:,1:]-R['q_'+v][:,1:,1])[w];mo=lambda v:100*np.abs(post-R['p_'+v])[w];td=100*np.abs(post-R['dr'])[w];D=R['D'][w];s=lambda x:x.sum(1);h=lambda v:ev.eq((R['p_'+v]>0)[w],(post>0)[w],D)
            o=dict(sin=round(pr(a).mean(),4),con=round(pr(b).mean(),4),mejora_precio=ev.boot(D,[s(pr(a)-pr(b))],[n])[0],mov_sin=round(mo(a).mean(),4),mov_con=round(mo(b).mean(),4),mov_tend=round(td.mean(),4),mov_gana_tend=ev.boot(D,[s(td-mo(b))],[n])[0],equil=[round(h(b)[0],3),h(b)[1]]);OUT[f'{nom}|{b}|{t}']=o;print(b,t,o)
json.dump(OUT,open('/tmp/w/ctx/resultados_E.json','w'),ensure_ascii=False,indent=1,default=float)
