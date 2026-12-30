"""Comparación pareada. python evalua.py [_10]"""
from base import *
from red import *
T=sys.argv[1] if len(sys.argv)>1 else '';F=dict(np.load(W/'np_filas.npz'));P=panel();sp=F['split'];f=F['f'];s5=F['sc'][:,None]*R5;Y=F['Y'];y=Y*s5;tr=sp=='train';M=json.load(open(W/'modelos_reg.json'))
def vol():
    e=np.zeros(len(f));g=np.zeros((len(f),5));S={}
    for (k,i),(d,lp) in P.items():
        r=np.diff(lp,prepend=lp[0]);v=np.var(r[1:21]);A=np.zeros(len(d));c=M['garch']['p'][i];h=c['v0'];H=np.zeros(len(d));pp=c['alfa']+c['beta'];lr=c['omega']/(1-pp)
        for t in range(1,len(d)):
            v=.94*v+.06*r[t]**2 if t>20 else v;A[t]=max(v**.5,1e-5);h=c['omega']+c['alfa']*(100*r[t]-c['mu'])**2+c['beta']*h;H[t]=h
        S[k,i]=(A,np.sqrt(np.cumsum(lr+(H[:,None]-lr)*pp**np.arange(5),1))/100)
    for n in range(len(f)):A,G=S[str(F['per'][n]),int(f[n])];e[n]=A[F['i'][n]];g[n]=G[F['i'][n]]
    return e[:,None]*R5,g
ew,ga=vol();Qn=lambda s:np.stack([np.quantile((y/s)[tr&(f==i)],Q,axis=0).T for i in range(4)])
tip=Qn(s5)[f]*s5[...,None];mod={'típica':tip,'repetir':np.stack([np.minimum(tip[...,0],-1e-9),0*y,np.maximum(tip[...,2],1e-9)],2),'EWMA':Qn(ew)[f]*ew[...,None],'GARCH':Qn(ga)[f]*ga[...,None]}
def lee(v):return np.load(W/f'np_out/{v}{T}.npz')['q'].mean(0)*s5[...,None]
for v in('A','B','C1','C2','D0','D'):mod[v]=lee(v)
C3={v:lee(v) for v in('C3a','C3b','C3c')}
# C4: típica + regresión contraída sobre figuras; lambda con 2015–2017
X=np.clip((F['pat']-F['pat'][tr].mean(0))/np.maximum(F['pat'][tr].std(0),1e-5),-6,6);res=Y-tip[...,1]/s5;Qd=lambda q:100*(y[...,None]-q);pin=lambda q:np.maximum(Q*Qd(q),(Q-1)*Qd(q)).mean(2);va=sp=='valid';b=None
for l in(1e2,1e3,1e4,1e5,1e6):
    w=np.linalg.solve(X[tr].T@X[tr]+l*np.eye(40),X[tr].T@res[tr]);q=tip+(X@w*s5)[...,None];z=pin(q)[va].mean()
    if b is None or z<b[0]:b=(z,l,q)
mod['C4']=b[2]
PI={k:pin(q) for k,q in mod.items()};PI['C3']=np.mean([pin(q) for q in C3.values()],0);AE={k:100*np.abs(y-q[...,1]) for k,q in mod.items()};AE['C3']=np.mean([100*np.abs(y-q[...,1]) for q in C3.values()],0)
from evalua_ic import pesos,ic
up=y>0
def eq(h,u):return float(.5*(h&u).sum()/max(u.sum(),1)+.5*(~h&~u).sum()/max((~u).sum(),1))
ORD=['repetir','típica','EWMA','GARCH','A','B','C1','C2','C3','C4','D0','D'];OUT={'lambda_C4':b[1],'validacion':{}};CS=['periodo,modelo,fondo,sesion,n,error_abs_pct,pinball_pct,cobertura80,direccion,direccion_equilibrada,dice_sube,sube_real']
pat=F['pat'].reshape(-1,5,8);inc=pat[:,:,0].max(1)>0;con=np.abs(pat[:,:,5]).max(1)>=np.exp(-1);fal=np.abs(pat[:,:,7]).max(1)>=np.exp(-1)
for nom,s in(('2015–2017 (selección)','valid'),('2018–2021','historical'),('2025–2026','real')):
    m=sp==s;ws=pesos(F['D'][m]);R=OUT[nom]={'n':int(m.sum()),'fechas':ws[2],'modelos':{},'dif':{}};print('\n##',nom,R['n'],'orígenes',ws[2],'fechas')
    for k in ORD:
        r=dict(pinball=PI[k][m].mean(),mae=AE[k][m].mean(),pinball_2a5=PI[k][m][:,1:].mean())
        if k!='C3':q=mod[k];c=(y>=q[...,0])&(y<=q[...,2]);r.update(cob=c[m].mean());
        if k not in('C3','repetir'):h=q[...,1]>0;r.update(dir=(h==up)[m].mean(),equil=eq(h[m],up[m]),sube=h[m].mean())
        R['modelos'][k]={a:round(float(v),5) for a,v in r.items()};print(f'{k:8s}',R['modelos'][k])
        if k!='C3':
            for i in range(4):
                for j in range(5):
                    w=m&(f==i);q=mod[k];CS.append(f"{nom},{k},{FN[i]},{j+1},{w.sum()},{AE[k][w,j].mean():.5f},{PI[k][w,j].mean():.5f},{((y>=q[...,0])&(y<=q[...,2]))[w,j].mean():.4f},{((q[...,1]>0)==up)[w,j].mean():.4f},{eq((q[...,1]>0)[w,j],up[w,j]):.4f},{(q[...,1]>0)[w,j].mean():.4f},{up[w,j].mean():.4f}")
    for a,c in(('B','A'),('B','C2'),('B','C3'),('B','típica'),('B','EWMA'),('B','GARCH'),('C1','A'),('C2','A'),('D','A'),('D','D0'),('D0','A'),('C1','típica'),('C4','típica'),('A','típica'),('A','EWMA'),('A','GARCH')):
        d=PI[a]-PI[c];e=AE[a]-AE[c];R['dif'][f'{a}−{c}']=dict(pinball=ic(ws,d[m]),pinball_2a5=ic(ws,d[m][:,1:]),mae=ic(ws,e[m]))
        print(f'{a}−{c}','pinball',R['dif'][f'{a}−{c}']['pinball'],'mae',R['dif'][f'{a}−{c}']['mae'][:3])
    R['subgrupos']={}
    for g,z in(('figura incompleta',inc),('confirmada hace ≤5',con),('falsa rotura hace ≤5',fal),('sin ninguna',~inc&~con&~fal)):R['subgrupos'][g]=dict(n=int((z&m).sum()),B_A=ic(ws,(PI['B']-PI['A'])[m],sel=z[m]),mae=ic(ws,(AE['B']-AE['A'])[m],sel=z[m]));print('  ',g,R['subgrupos'][g])
    # 20 casillas B−A: Holm con p del remuestreo
    p=[]
    for i in range(4):
        for j in range(5):
            x=(PI['B']-PI['A'])[m][:,j];sel=f[m]==i;w,ix,g=ws;a=np.bincount(ix[sel],weights=x[sel],minlength=g);c=np.bincount(ix[sel],minlength=g);r=(w@a)/np.maximum(w@c,1);p.append((min(1,2*min((r>=0).mean(),(r<=0).mean())+1/4000),FN[i],j+1,round(float(x[sel].mean()),5)))
    p.sort();R['casillas_mejor']=[(*q,'Holm %.3f'%min(1,q[0]*(20-n))) for n,q in enumerate(p[:4])];print('  casillas',R['casillas_mejor'])
json.dump(OUT,open(W/f'np_out/resultados{T}.json','w'),ensure_ascii=False,indent=1);open(W/f'np_out/metricas{T}.csv','w').write('\n'.join(CS)+'\n')
