import ev,red,numpy as np,json
from ev import boot,eq,FN
QQ=np.array([.1,.5,.9]);r5=np.sqrt(np.arange(1,6));OUT={}
def rk(a):return np.argsort(np.argsort(a))
for nom,ks,s in(('2018–2021',['2018','2019','2020','2021'],'historical'),('2025–2026',['real'],'real')):
    A=ev.bloque('A',ks,'largo',['O','O+C','O+M','O+N','TODOS'],[1,2,3]);G=np.load(f'/tmp/w/gpt3/neural-context/pro-model/q_{s}.npz');ia={(f,str(d)):i for i,(f,d) in enumerate(zip(A['f'],A['D']))};ig=[(j,ia[f,str(d)]) for j,(f,d) in enumerate(zip(G['f'],G['D'])) if (f,str(d)) in ia];jg,ja=map(list,zip(*ig));sc=G['sc'][jg][:,None]*r5
    Y=G['Y'][jg]*sc;assert np.abs(Y-A['y'][ja][:,1:]).max()<1e-5;f=G['f'][jg];D=A['D'][ja];P={'Típica':G['tip'][jg]*sc[...,None],'NEURAL 01':A['tft'][ja][:,:5]}
    P.update({'X36 '+k:A['q_'+k][ja][:,1:] for k in('O','O+C','O+M','O+N','TODOS')});P.update({'GPT '+k:G[k][jg]*sc[...,None] for k in('precio','calendario','calendario_mercado','contexto_eventos')})
    L={}
    for k,q in P.items():
        e=100*(Y[...,None]-q);pb=np.maximum(QQ*e,(QQ-1)*e);sg=np.maximum((q[...,2]-q[...,0])/2.563,1e-5);L[k]=dict(mae=100*np.abs(Y-q[...,1]),pin=pb.mean(2),cola=pb[...,[0,2]].mean(2),ql=np.log((100*sg)**2)+(Y/sg)**2,sg=sg,cob=(Y>=q[...,0])&(Y<=q[...,2]))
    n5=np.full(len(Y),5.);S=lambda x:x.sum(1);print('\n##',nom,'orígenes comunes',len(Y))
    for k,l in L.items():
        ref='X36 O' if k.startswith('X36') else 'GPT precio';o=dict(mae=l['mae'].mean(),pin=l['pin'].mean(),cola=l['cola'].mean(),qlike=l['ql'].mean(),cob=l['cob'].mean(),rango=float(np.mean([np.corrcoef(rk(l['sg'][f==i,h]),rk(np.abs(Y[f==i,h])))[0,1] for i in range(4) for h in range(5)])))
        h,ic=eq(P[k][...,1]>0,Y>0,D);o['equil']=[round(h,3),ic]
        for m in('cola','ql'):
            o[m+'_vs_tipica']=boot(D,[S(L['Típica'][m]-l[m])],[n5])[0]
            if k not in('Típica','NEURAL 01',ref):o[m+'_vs_precio']=boot(D,[S(L[ref][m]-l[m])],[n5])[0]
        o={a:(round(float(b),4) if not isinstance(b,list) else b) for a,b in o.items()};OUT[f'{nom}|{k}']=o;print(f'{k:26s}',o)
    for k in('X36 O+M','X36 TODOS','GPT calendario_mercado','GPT contexto_eventos'):
        print(k,'QLIKE gana a la típica por fondo y sesión:',{FN[i]:[round(float((L['Típica']['ql']-L[k]['ql'])[f==i,h].mean()),3) for h in range(5)] for i in range(4)})
json.dump(OUT,open('/tmp/w/ctx/resultados_V.json','w'),ensure_ascii=False,indent=1)
