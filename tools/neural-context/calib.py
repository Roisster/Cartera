import ev,red,datos,numpy as np,json
FN=ev.FN;QQ=np.array([.1,.5,.9]);r5=np.sqrt(np.arange(1,6));rng=np.random.default_rng(3630)
def pesos(D,b=30,n=2500):
    u,ix=np.unique(D,return_inverse=True);g=len(u);s=rng.integers(0,g,(n,-(-g//b)));k=((s[...,None]+np.arange(b))%g).reshape(n,-1)[:,:g];W=np.zeros((n,g))
    for i in range(n):W[i]=np.bincount(k[i],minlength=g)
    return W,ix,g
def ic(W,x,sel=None):
    w,ix,g=W;sel=np.ones(len(x),bool) if sel is None else sel;x=x.reshape(len(x),-1).mean(1)[sel];i=ix[sel];a=np.bincount(i,weights=x,minlength=g);c=np.bincount(i,minlength=g);r=(w@a)/np.maximum(w@c,1e-9);return [round(float(x.mean()),5),*np.quantile(r,[.025,.975]).round(5).tolist()]
# EWMA por fondo y tramo; cuantiles normalizados con orígenes cuyo resultado vence en 2004–2014
EW={};QE=np.zeros((4,5,3));SER=[]
for f,tr in enumerate(datos.fondos()):
    Z=[]
    for s in tr:
        d=[a for a,_ in s];lp=np.array([b for _,b in s]);r=np.diff(lp,prepend=lp[0]);v=np.var(r[1:21]);sg=np.zeros(len(d))
        for i in range(1,len(d)):v=.94*v+.06*r[i]**2 if i>20 else v;sg[i]=max(v**.5,1e-5)
        for i,a in enumerate(d):EW[f,a]=sg[i]
        SER.append((f,d));Z+=[(lp[i+1:i+6]-lp[i])/(sg[i]*r5) for i in range(83,len(d)-5) if d[i]>='2004' and d[i+5]<'2015-01-01']
    QE[f]=np.quantile(np.stack(Z),QQ,axis=0).T
POS={(f,a):(j,i) for j,(f,d) in enumerate(SER) for i,a in enumerate(d)}
def adapta(q,Y,f,D,g=.02):
    """q,Y en log. s por fondo y sesión; usa solo resultados vencidos con un día de retraso"""
    o=q.copy()
    for k in range(4):
        w=np.where(f==k)[0];w=w[np.argsort(D[w])];ps=[POS[k,D[i]][1] for i in w]
        for h in range(5):
            ls=0.;j=0
            for n,i in enumerate(w):
                while j<n and ps[j]+h+1+1<=ps[n]:
                    a=w[j];ls+=g*(float(not(o[a,h,0]<=Y[a,h]<=o[a,h,2]))-.2);j+=1
                m=q[i,h,1];o[i,h]=m+(q[i,h]-m)*np.exp(ls)
    return o
OUT={};CSV=['prueba,modelo,fondo,sesion,n,error_pct,direccion_equilibrada,pinball_pct,cobertura80,cobertura_ic_bajo,cobertura_ic_alto,bajo_Q10,sobre_Q90']
for nom,ks,s in(('2018-2021',['2018','2019','2020','2021'],'historical'),('2025-2026',['real'],'real')):
    G=np.load(f'/tmp/w/gpt3/neural-context/pro-model/q_{s}.npz');f=G['f'];D=G['D'].astype(str);sc=G['sc'][:,None]*r5;Y=G['Y']*sc
    A=ev.bloque('A',ks,'largo',['O','TODOS'],[1,2,3]);ia={(a,str(b)):i for i,(a,b) in enumerate(zip(A['f'],A['D']))};ja=[ia[a,b] for a,b in zip(f,D)];assert np.abs(Y-A['y'][ja][:,1:]).max()<1e-5
    P={'tipica':G['tip']*sc[...,None],'EWMA':QE[f]*(np.array([EW[a,b] for a,b in zip(f,D)])[:,None]*r5)[...,None],'red01':A['tft'][ja][:,:5],'X36_O':A['q_O'][ja][:,1:],'X36_TODOS':A['q_TODOS'][ja][:,1:],**{'GPT_'+k:G[k]*sc[...,None] for k in('precio','calendario','calendario_mercado','contexto_eventos')}}
    for k in('EWMA','red01','X36_O','X36_TODOS','GPT_precio','GPT_contexto_eventos'):P[k+'+diario']=adapta(P[k],Y,f,D)
    corte=np.sort(D)[len(D)//2];Y2=np.where((np.array([POS[a,b][1] for a,b in zip(f,D)])[:,None]+np.arange(1,6))>np.array([np.searchsorted(SER[POS[a,b][0]][1],corte) for a,b in zip(f,D)])[:,None],Y+.5,Y);B=adapta(P['X36_O'],Y2,f,D);k0=D<=corte;print(nom,'causal: cambio antes de',corte,np.abs(B-P['X36_O+diario'])[k0].max(),'| después',np.abs(B-P['X36_O+diario'])[~k0].max().round(4))
    W=pesos(D);pin={};col={};R=OUT[nom]={'n':len(Y)}
    for k,q in P.items():e=100*(Y[...,None]-q);z=np.maximum(QQ*e,(QQ-1)*e);pin[k]=z.mean(2);col[k]=z[...,[0,2]].mean(2)
    for k,q in P.items():
        lo,hi=Y<q[...,0],Y>q[...,2];c=(~lo&~hi).astype(float);r=R[k]={'cobertura':ic(W,c),'bajo_Q10':round(float(lo.mean()),4),'sobre_Q90':round(float(hi.mean()),4),'anchura':round(float(100*(q[...,2]-q[...,0]).mean()),3),'pinball':round(float(pin[k].mean()),5),'pin_vs_tipica':ic(W,pin[k]-pin['tipica']),'pin_vs_EWMA':ic(W,pin[k]-pin['EWMA']),'colas_vs_EWMA':ic(W,col[k]-col['EWMA'])}
        if '+' in k:r['pin_vs_congelada']=ic(W,pin[k]-pin[k[:-7]])
        r['casillas']={FN[i]:[ic(W,c[:,h],f==i) for h in range(5)] for i in range(4)};L=[x for v in r['casillas'].values() for x in v];r['mal']=sum(not(x[1]<=.8<=x[2]) for x in L);r['desvio_medio']=round(float(np.mean([abs(x[0]-.8) for x in L])),4)
        print(k,{a:b for a,b in r.items() if a!='casillas'})
        for i in range(4):
            for h in range(5):
                w=f==i;x=r['casillas'][FN[i]][h];CSV.append(f"{nom},{k},{FN[i]},{h+1},{w.sum()},{100*np.abs(Y[w,h]-q[w,h,1]).mean():.5f},{ev.eq(q[w,h,1]>0,Y[w,h]>0):.4f},{pin[k][w,h].mean():.5f},{x[0]},{x[1]},{x[2]},{lo[w,h].mean():.4f},{hi[w,h].mean():.4f}")
    up=Y>0
    for k in('precio','calendario','calendario_mercado','contexto_eventos'):
        b=(G['pr_'+k]-up)**2;R['GPT_'+k]['brier']=[round(float(b.mean()),5),*ic(W,b-(G['ptip']-up)**2)];print('Brier',k,R['GPT_'+k]['brier'],'ref',round(float(((G['ptip']-up)**2).mean()),5))
    for k in('GPT_precio','GPT_contexto_eventos','X36_O','X36_TODOS','X36_O+diario','EWMA'):print(k,{a:[round(100*x[0],1) for x in v] for a,v in R[k]['casillas'].items()})
json.dump(OUT,open('/tmp/w/ctx/resultados_K.json','w'),ensure_ascii=False,indent=1)
open('/tmp/w/ctx/metricas_K.csv','w').write('\n'.join(CSV)+'\n')
