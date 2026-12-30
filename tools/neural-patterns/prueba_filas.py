"""Entradas completas de la red (precio, figuras, estadísticos y mercado): se corta TODO en la fecha X, se rehacen y se comparan con las usadas."""
from base import *;import detectores as det,filas
F=dict(np.load(W/'np_filas.npz'));P=panel();CF=filas.CF;rng=np.random.default_rng(5);mx=0;n=0;c0=filas._csv
def precio(lp):
    r=np.diff(lp,prepend=lp[0]);o=[]
    for i in range(len(lp)-24,len(lp)):o.append([r[i],lp[i]-lp[i-5],lp[i]-lp[i-15],lp[i]-lp[i-30],lp[i]-lp[i-60],max(np.std(r[i-19:i+1]),.0005),np.std(r[i-59:i+1]),lp[i]-max(lp[i-59:i+1])])
    s=np.array(o,np.float32);return np.r_[s[-1],s[-4:].mean(0),s[-12:].mean(0),s.mean(0)]
for n0 in rng.choice(len(F['f']),60,replace=False):
    d,lp=P[str(F['per'][n0]),int(F['f'][n0])];i=int(F['i'][n0]);X=d[i];lp=lp[:i+1].copy()
    def corta(a,b,X=X):D,V=c0(a,b);k=[q<X for q in D];return [q for q,z in zip(D,k) if z],V[np.array(k)]
    filas._csv=corta;a=np.r_[precio(lp),det.recorre(lp,CF)[1][-1],filas.estad(lp,i),filas.mercado([X])[0]];b=np.r_[F['P'][n0][4:],F['pat'][n0],F['est'][n0],F['mk'][n0]];mx=max(mx,float(np.abs(a-b).max()));n+=1
print('filas rehechas con los datos cortados en su fecha:',n,'diferencia máxima %.2e'%mx);assert mx<1e-5
