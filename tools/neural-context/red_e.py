"""X36: una arquitectura, bloques encendidos o apagados. python red.py CORTE VARIANTE FOLD SEMILLA"""
import sys,os;os.environ['OMP_NUM_THREADS']='1'
import numpy as np,torch,torch.nn as nn;torch.set_num_threads(1)
W='/tmp/w/ctx/'
P0,P1,CC,MM,NNN=list(range(8)),list(range(16)),list(range(16,33)),list(range(33,60)),list(range(60,83))
VAR={'O':(P0,0),'P':(P1,0),'O+C':(P0+CC,1),'O+M':(P0+MM,0),'O+N':(P0+NNN,0),'TODOS':(P1+CC+MM+NNN,1),'TODOS-N':(P1+CC+MM,1)}
EE=list(range(83,99))
VAR.update({'O+E':(P0+EE,0),'O+M+E':(P0+MM+EE,0),'TODOS+E':(P1+CC+MM+NNN+EE,1)})
FOLDS={'2018':('2015-12-31','2016-01-01','2017-12-31'),'2019':('2016-12-31','2017-01-01','2018-12-31'),'2020':('2017-12-31','2018-01-01','2019-12-31'),'2021':('2018-12-31','2019-01-01','2020-12-31'),'real':('2019-12-31','2020-01-01','2021-12-31')}
Q=torch.tensor([.1,.5,.9])
def carga(corte):
    z=np.load(W+f'filas_{corte}.npz');Z={k:z[k] for k in z.files};q=W+f'filasE_{corte}.npy'
    if os.path.exists(q):Z['X']=np.concatenate([Z['X'],np.load(q)],2)
    return Z
def partes(Z,k,desde='2004-01-01'):
    tr,va,ve=FOLDS[k];g,N,F=Z['g'],Z['Nn'],Z['fin']
    return (g==0)&(F<=tr)&(Z['D']>=desde),(g==0)&(N>=va)&(F<=ve),(g==1) if k=='real' else (g==0)&(N>=k+'-01-01')&(N<=k+'-12-31')&(F<='2021-12-31')
def norma(X,cob):
    mu,sd=X.reshape(-1,X.shape[2]).mean(0),X.reshape(-1,X.shape[2]).std(0);
    if cob is not None:
        q=X.reshape(-1,X.shape[2]);q=q[q[:,cob]>0];c=NNN[:-1];mu[c]=0;sd[c]=q[:,c].std(0) if len(q)>99 else 1
        mu[cob]=0;sd[cob]=1
    mu[83:]=0;sd[83:]=1   # sorpresas: ya en unidades fijas (10 pb)
    return mu,np.maximum(sd,1e-4)
class Red(nn.Module):
    def __init__(s,F,fut,H=16,C=2):
        super().__init__();s.F,s.H,s.C=F,H,C;s.vs=nn.Linear(F,F);nn.init.normal_(s.vs.weight,0,.05);nn.init.zeros_(s.vs.bias);s.l=nn.LSTM(F+4,H,batch_first=True);s.a=nn.Linear(H,C,bias=False);s.g=nn.Linear(H*(C+1),H*(C+1));s.dr=nn.Dropout(.2);s.o=nn.Linear(H*(C+1),18);nn.init.normal_(s.o.weight,0,.02)
        with torch.no_grad():s.o.bias[:]=torch.tensor([0.]*6+[.9]*12)
        s.s=nn.Parameter(torch.zeros(4,F,6));s.dt=nn.Parameter(torch.zeros(4,6));s.fut=fut
        if fut:s.c1=nn.Linear(13,8);s.c2=nn.Parameter(torch.zeros(4,8))
    def forward(s,X,I,K,det=False):
        e=nn.functional.one_hot(I,4).float();v=torch.softmax(s.vs(X),2);x=torch.cat([X*v*s.F,e[:,None].expand(-1,X.shape[1],-1)],2);M,_=s.l(x);A=torch.softmax(s.a(M)/s.H**.5,1);c=torch.einsum('btc,bth->bch',A,M).flatten(1);u=torch.cat([M[:,-1],c],1);u=u*torch.sigmoid(s.g(u));r=s.o(s.dr(u))
        m=r[:,:6]+s.dt[I]+torch.einsum('bf,bfh->bh',s.dr(X[:,-1]),s.s[I])        # [estimación de N, movimiento posterior a 1..5]
        if s.fut:m=torch.cat([m[:,:1],m[:,1:]+(torch.tanh(s.c1(K))*s.c2[I][:,None]).sum(2)],1)
        return (m,r[:,6:12],r[:,12:]) if not det else (m,r[:,6:12],r[:,12:],v,A,M,u)
R1=torch.arange(1,6).float()**.5;R6=torch.arange(1,7).float()**.5
def cuant(o,corte):
    """cuantiles del cambio acumulado desde D en unidades de volatilidad: columna 0 = N, 1..5 = N+1..N+5"""
    m,a,b=o[:3];sp=nn.functional.softplus
    if corte=='A':m=torch.cat([0*m[:,:1],m[:,1:]],1);e=torch.cat([torch.ones(1),R1])
    else:e=R6
    c=torch.cat([m[:,:1],m[:,:1]+m[:,1:]*R1],1);return torch.stack([c-sp(a)*e,c,c+sp(b)*e],2),m[:,1:]*R1
def perdida(o,Y,corte):
    q,post=cuant(o,corte);e=(R6 if corte=='B' else torch.cat([torch.ones(1),R1]));d=(Y[:,:,None]-q)/e[:,None];l=torch.maximum(Q*d,(Q-1)*d);l=l[:,1:].mean() if corte=='A' else l.mean();dp=(Y[:,1:]-Y[:,:1]-post)/R1;return l+.5*dp.abs().mean()/1.5
def datos(Z,m,ix,mu,sd):
    X=np.clip((Z['X'][m][:,:,ix]-mu[ix])/sd[ix],-6,6).astype(np.float32);return torch.tensor(X),torch.tensor(Z['f'][m]),torch.tensor(Z['fut'][m]),torch.tensor((Z['y'][m]/Z['sc'][m][:,None]).astype(np.float32))
def pred(R,S,corte):
    R.eval()
    with torch.no_grad():return [torch.cat(x) for x in zip(*[cuant(R(*(z[j:j+1024] for z in S[:3])),corte) for j in range(0,len(S[0]),1024)])]
def entrena(Z,var,k,seed,corte,desde='2004-01-01',ep=12):
    ix,fut=VAR[var];tr,va,te=partes(Z,k,desde);mu,sd=norma(Z['X'][tr],82 if 82 in ix else None);A,B,Cc=(datos(Z,q,ix,mu,sd) for q in(tr,va,te));torch.manual_seed(seed);R=Red(len(ix),fut);op=torch.optim.AdamW(R.parameters(),.002,weight_decay=1e-3)
    with torch.no_grad():
        for f in range(4):y=A[3][A[1]==f];R.dt[f]=torch.cat([y[:,0].median()[None]*(corte=='B'),((y[:,1:]-y[:,:1])/R1).median(0)[0]])
    best=9e9;n=len(A[0]);bs=256 if n>6000 else 64
    for e in range(ep):
        R.train();o=torch.randperm(n)
        for j in range(0,n,bs):
            b=o[j:j+bs];l=perdida(R(A[0][b],A[1][b],A[2][b]),A[3][b],corte);op.zero_grad();l.backward();nn.utils.clip_grad_norm_(R.parameters(),1.);op.step()
        R.eval()
        with torch.no_grad():v=float(perdida(R(*B[:3]),B[3],corte))
        if v<best:best,be,keep=v,e+1,{a:b.clone() for a,b in R.state_dict().items()}
        elif e+1-be>=4:break
    R.load_state_dict(keep);q,p=pred(R,Cc,corte);return R,q.numpy(),p.numpy(),be,best,n,mu,sd
if __name__=='__main__':
    import time;corte,tag,semis=sys.argv[1:4];Z=carga(corte);os.makedirs('/tmp/w/out',exist_ok=True)
    for t in tag.split(';'):
        var,k,mod=t.split('/')
        for s in semis.split(','):
            o=f'/tmp/w/out/{corte}_{var}_{k}_{mod}_{s}.npz'
            if os.path.exists(o):continue
            t0=time.time();_,q,p,be,best,n,_,_=entrena(Z,var,k,int(s),corte,'2004-01-01' if mod=='largo' else '2013-06-01');np.savez_compressed(o,q=q,p=p,be=be,val=best);print(t,s,'filas',n,'época',be,'val',round(best,5),round(time.time()-t0,1),'s',flush=True)
