import sys,json,os;sys.path[:0]=['/tmp/w/ctx','/tmp/w/orig'];os.environ['OMP_NUM_THREADS']='2'
import numpy as np,red,datos;import train as told
rng=np.random.default_rng(36);FN=['World','Emergentes','Small-Cap','Global Bond'];S5=np.sqrt(np.arange(1,6))
def boot(D,num,den,als=(.05,),n=2000,b=20):
    u,ix=np.unique(D,return_inverse=True);g=len(u);A=[np.bincount(ix,weights=np.asarray(a,float),minlength=g) for a in[*num,*den]];m=len(num);s=rng.integers(0,g,(n,(g+b-1)//b));k=((s[...,None]+np.arange(b))%g).reshape(n,-1)[:,:g]
    x=sum(A[i][k].sum(1)/np.maximum(A[m+i][k].sum(1),1e-9) for i in range(m))/m;return [np.quantile(x,[a/2,1-a/2]).round(4).tolist() for a in als]
def publicada():
    M=json.load(open('/tmp/w/orig/model.json'));p={k:np.array(w,np.float32) for k,w in M['weights'].items()};mu,sd=np.array(M['mean']),np.array(M['std']);o={}
    for f,tr in enumerate(datos.fondos()):
        for s in tr:
            d=[a for a,_ in s];lp=np.array([b for _,b in s]);r=np.diff(lp,prepend=lp[0]);n=len(d);ft=np.zeros((n,8))
            for i in range(60,n):ft[i]=[r[i],lp[i]-lp[i-5],lp[i]-lp[i-15],lp[i]-lp[i-30],lp[i]-lp[i-60],max(np.std(r[i-19:i+1]),.0005),np.std(r[i-59:i+1]),lp[i]-max(lp[i-59:i+1])]
            z=np.clip((ft-mu)/sd,-7,7).astype(np.float32);ix=np.arange(83,n);X=np.stack([z[i-23:i+1] for i in ix]);q=np.concatenate([told.forward(p,X[j:j+1024],np.full(len(X[j:j+1024]),f))[0] for j in range(0,len(X),1024)]);
            for i,a in zip(ix,q):o[f,d[i]]=a[:6]*ft[i,5]*np.sqrt(np.arange(1,7))[:,None]
    return o
TFT=publicada()
def lineal(Z,k,desde):
    tr,va,te=red.partes(Z,k,desde);tr=tr|va;mu,sd=red.norma(Z['X'][tr],82);c=red.VAR['TODOS'][0];z=lambda m:np.concatenate([np.clip((Z['X'][m][:,-1][:,c]-mu[c])/sd[c],-6,6),Z['fut'][m].reshape(m.sum(),-1),np.ones((m.sum(),1))],1);A,B=z(tr),z(te);Y=Z['y'][tr]/Z['sc'][tr][:,None];o=np.zeros((len(B),6));fa,fb=Z['f'][tr],Z['f'][te]
    for f in range(4):a=A[fa==f];o[fb==f]=B[fb==f]@np.linalg.solve(a.T@a+.1*len(a)*np.eye(a.shape[1]),a.T@Y[fa==f])
    return o*Z['sc'][te][:,None]
def bloque(corte,ks,mod,vs,semis):
    Z=red.carga(corte);L=[];desde='2004-01-01' if mod=='largo' else '2013-06-01'
    for k in ks:
        tr,va,te=red.partes(Z,k,desde);sc=Z['sc'][te][:,None];y=Z['y'][te];f=Z['f'][te];Yt=Z['y'][tr|va]/Z['sc'][tr|va][:,None];ft=Z['f'][tr|va];dr=np.stack([np.median(Yt[ft==i][:,1:]-Yt[ft==i][:,:1],0) for i in range(4)])[f]*sc
        d0=np.stack([np.median(Yt[ft==i],0) for i in range(4)])[f]*sc
        r=dict(y=y,f=f,D=Z['Nn'][te],prev=Z['prev'][te],dr=dr,d0=d0,lin=lineal(Z,k,desde),tft=np.stack([TFT[a,b] for a,b in zip(f,Z['D'][te])]))
        for v in vs:
            z=[np.load(f'/tmp/w/out/{corte}_{v}_{k}_{mod}_{s}.npz') for s in semis];r['q_'+v]=np.mean([a['q'] for a in z],0)*sc[:,:,None];r['p_'+v]=np.mean([a['p'] for a in z],0)*sc
        L.append(r)
    return {a:np.concatenate([r[a] for r in L]) for a in L[0]}
def eq(h,u,D=None):
    n=lambda x:x.reshape(len(x),-1).sum(1).astype(float);v=.5*(h&u).sum()/max(u.sum(),1)+.5*(~h&~u).sum()/max((~u).sum(),1);return (float(v),boot(D,[n(h&u),n(~h&~u)],[n(u),n(~u)])[0]) if D is not None else float(v)
def evalua(R,vs,corte,base='O'):
    y=R['y'];D=R['D'];n0=1;post=y[:,1:]-y[:,:1];up=post>0;o={};s=lambda a:a.sum(1);n5=np.full(len(y),5.);C={}   # C: (mediana precio N+1..5, mov posterior, m0)
    if corte=='A':tf=R['tft'][:,:5,1];tp=tf;t0=np.zeros(len(y))
    else:tf=R['tft'][:,1:,1];t0=R['tft'][:,0,1];tp=tf-t0[:,None]
    C['repetir VL conocido']=(0*post,0*post,0*y[:,0]);C['tendencia fija']=(R['d0'][:,1:],R['dr'],R['d0'][:,0]);C['red publicada (TFT-01)']=(tf,tp,t0);C['regresión lineal']=(R['lin'][:,1:],R['lin'][:,1:]-R['lin'][:,:1],R['lin'][:,0])
    for v in vs:C[v]=(R['q_'+v][:,1:,1],R['p_'+v],R['q_'+v][:,0,1])
    E={k:100*np.abs(y[:,1:]-c[0]) for k,c in C.items()}
    for k,(m,p,m0) in C.items():
        r=o[k]=dict(error=float(E[k].mean()),err_N=float(100*np.abs(y[:,0]-m0).mean()))
        if k!='repetir VL conocido':
            r['equil'],r['equil_ic']=eq(p>0,up,D);r['acierto']=float(((p>0)==up).mean());r['dice_sube']=float((p>0).mean());pr=R['prev'];pe=pr-(y[:,0]-m0);g=(post[:,4]>0)!=(pr>0);gp=(p[:,4]>0)!=(pe>0);r['giro_equil'],r['giro_ic']=eq(gp[:,None],g[:,None],D)
        if k in vs:
            r['q_err']={'plana':float(100*np.abs(y[:,1:]-m0[:,None]).mean()),'tendencia':float(100*np.abs(y[:,1:]-m0[:,None]-R['dr']).mean())}
            for a,b in(('plana',m0[:,None]),('tendencia',m0[:,None]+R['dr'])):r['gana_'+a]=[round(float((100*np.abs(y[:,1:]-b)-E[k]).mean()),4),*boot(D,[s(100*np.abs(y[:,1:]-b)-E[k])],[n5])]
            if k!=base:r['gana_base']=[round(float((E[base]-E[k]).mean()),4),*boot(D,[s(E[base]-E[k])],[n5],(.05,.01))]
            r['gana_tft']=[round(float((E['red publicada (TFT-01)']-E[k]).mean()),4),*boot(D,[s(E['red publicada (TFT-01)']-E[k])],[n5])]
            # solo el movimiento posterior a N, sin el efecto de estimar N
            em=100*np.abs(post-p);r['err_mov']=float(em.mean());r['mov_gana_tend']=[round(float((100*np.abs(post-R['dr'])-em).mean()),4),*boot(D,[s(100*np.abs(post-R['dr'])-em)],[n5])]
            q=R['q_'+k][:,1:];r['cob']=((y[:,1:]>=q[...,0])&(y[:,1:]<=q[...,2])).mean(0).round(3).tolist();r['cobertura']=float(np.mean(r['cob']));e=100*(y[:,1:,None]-q);r['pinball']=float(np.maximum(red.Q.numpy()*e,(red.Q.numpy()-1)*e).mean())
            r['cel']=[]
            for f in range(4):
                for h in range(5):
                    w=R['f']==f;x=dict(fondo=FN[f],h=h+1,error=float(E[k][w,h].mean()),rep=float(E['repetir VL conocido'][w,h].mean()),tend=float(100*np.abs(y[w,1+h]-m0[w]-R['dr'][w,h]).mean()),tft=float(E['red publicada (TFT-01)'][w,h].mean()),base=float(E[base][w,h].mean()),acierto=float(((p>0)==up)[w,h].mean()),sube=float(up[w,h].mean()),cob=float(((y[:,1+h]>=q[:,h,0])&(y[:,1+h]<=q[:,h,2]))[w].mean()))
                    x['equil'],x['equil_ic']=eq((p>0)[w,h:h+1],up[w,h:h+1],D[w]);one=np.ones(w.sum())
                    x['gana_tend']=boot(D[w],[100*np.abs(y[w,1+h]-m0[w]-R['dr'][w,h])-E[k][w,h]],[one],(.0025,))[0];x['gana_base']=boot(D[w],[(E[base]-E[k])[w,h]],[one],(.0025,))[0] if k!=base else None;r['cel'].append(x)
    o['n']=len(y);o['sube']=float(up.mean());return o
if __name__=='__main__':
    semis=[int(x) for x in sys.argv[1].split(',')];OUT={}
    for corte in sys.argv[2].split(','):
        for mod,vs in(('largo',['O','P','O+C','O+M','O+N','TODOS']),('corto',['O','O+N','TODOS-N','TODOS'])):
            for nom,ks in(('2018–2021',['2018','2019','2020','2021']),('2025–2026',['real'])):
                R=bloque(corte,ks,mod,vs,semis);o=evalua(R,vs,corte);OUT[f'{corte}|{mod}|{nom}']=o;print('\n##',corte,mod,nom,'n',o['n'],'sube %.3f'%o['sube'])
                for k,r in o.items():
                    if isinstance(r,dict):print(f'{k:24s}',{a:(round(b,4) if isinstance(b,float) else b) for a,b in r.items() if a not in('cel','cob')})
    json.dump(OUT,open('/tmp/w/ctx/resultados.json','w'),ensure_ascii=False,indent=1)
