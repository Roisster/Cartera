import sys;sys.path.insert(0,'/tmp/w/ctx');import numpy as np,pandas as pd,datos as d,datetime as dt
def tabla(p='/tmp/w/ev/'):
    u=pd.read_excel(p+'USMPD.xlsx',sheet_name='Monetary Events');b=pd.read_excel(p+'EA-MPD.xlsx',sheet_name='Monetary Event Window')
    U=pd.DataFrame(dict(date=pd.to_datetime(u.Date,errors='coerce'),bank='Fed',s=pd.to_numeric(u.OIS1Y,errors='coerce')*100,c=pd.to_numeric(u.MP1,errors='coerce')*100))
    T=pd.Timestamp;f=pd.to_datetime(b.date,errors='coerce').replace({T('2025-06-03'):T('2025-03-06'),T('2025-05-06'):T('2025-06-05'),T('2025-11-09'):T('2025-09-11')})
    B=pd.DataFrame(dict(date=f,bank='BCE',s=pd.to_numeric(b.OIS_1Y,errors='coerce'),c=pd.to_numeric(b.OIS_1M,errors='coerce')))
    e=pd.concat([U,B]).dropna(subset=['date','s']).sort_values('date');y=e.date.dt.year;return e[y.between(2004,2021)|y.between(2025,2026)]
EN=['sorpresa 1 año','sorpresa corto','magnitud','hay acontecimiento','antigüedad','sorpresa apagada','sorpresa × VIX','sorpresa × 5 días previos']
def bloqueE(e,ds,vix,r5):
    X=np.zeros((len(ds),16))
    for b,k in enumerate(('Fed','BCE')):
        g=e[e.bank==k];f=[str(x)[:10] for x in g.date];s=g.s.to_numpy()/10;c=np.nan_to_num(g.c.to_numpy())/10
        for i,x in enumerate(ds):
            j=np.searchsorted(f,x,side='left')-1          # estrictamente anterior: disponible al día siguiente
            if j<0:continue
            a=(d.F_(x)-d.F_(f[j])).days
            if a<=14:q=np.clip(s[j],-4,4);X[i,8*b:8*b+8]=[q,np.clip(c[j],-4,4),abs(q),1,a/14,q*np.exp(-a/5),q*vix[i],q*r5[i]]
    return X
def construye(e,corte='B'):
    Z=np.load(f'/tmp/w/ctx/filas_{corte}.npz');X=Z['X'];n=len(X);m={}
    # por fila, los 24 pasos: fecha de emisión, VIX y rentabilidad previa ya conocidos en ese paso
    o=np.zeros((n,24,16),np.float32);F=d.fondos();pos={}
    for f in range(4):
        for g in(0,1):
            ds=[a for a,_ in F[f][g]];ix={q:i for i,q in enumerate(ds)};w=np.where((Z['f']==f)&(Z['g']==g))[0]
            vix=np.zeros(len(ds));r5=np.zeros(len(ds))
            for r in w:j=ix[Z['Nn'][r]];vix[j-23:j+1]=X[r,:,33+11+2];r5[j-23:j+1]=X[r,:,1]
            E=bloqueE(e,ds,np.clip(vix,-3,3)/2,np.clip(r5,-3,3)/2)
            for r in w:j=ix[Z['Nn'][r]];o[r]=E[j-23:j+1]
    np.save(f'/tmp/w/ctx/filasE_{corte}.npy',o);print('con acontecimiento reciente',int((o[:,-1,3]>0).sum()),int((o[:,-1,11]>0).sum()),'de',n)
def continuacion(e):
    rng=np.random.default_rng(5);F=d.fondos()
    for bank in('Fed','BCE'):
        for f,n in enumerate(['World','Emergentes','Small-Cap','Global Bond']):
            R=[]
            for g in(0,1):
                ds=[a for a,_ in F[f][g]];lp=np.array([b for _,b in F[f][g]])
                for z in e[e.bank==bank].itertuples():
                    q=str(z.date)[:10];j=np.searchsorted(ds,q,side='right')
                    if 0<j and j+5<len(ds) and ds[0]<q:R.append((q,z.s/10,100*(lp[j+5]-lp[j]),100*(lp[j]-lp[np.searchsorted(ds,q)-1])))
            q=np.array([r[0] for r in R]);A=np.array([r[1:] for r in R],float)
            def pend(x,y):x=np.clip(x,-3,3)-np.clip(x,-3,3).mean();return (x*(y-y.mean())).sum()/(x*x).sum()
            def ic(m):a=A[m];b=[pend(*a[i][:,:2].T) for i in rng.integers(0,len(a),(2000,len(a)))];return len(a),round(pend(a[:,0],a[:,1]),3),np.quantile(b,[.025,.975]).round(3).tolist()
            m1=q<'2015';m2=~m1;print(bank,n,'continuación a 5 sesiones por +10 pb | 2004–14',ic(m1),'| 2015–21 y 25–26',ic(m2),'| reacción inmediata',round(pend(A[:,0],A[:,2]),3))
if __name__=='__main__':
    e=tabla();print('acontecimientos',e.bank.value_counts().to_dict(),len(e));construye(e);continuacion(e)
