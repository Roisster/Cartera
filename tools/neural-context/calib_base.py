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
