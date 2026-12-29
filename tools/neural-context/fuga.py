"""Efecto de la fuga sin reentrenar ninguna red. La regresión usa los mismos coeficientes de siempre (se resuelve con los datos de entrenamiento, ya pasados);
en la evaluación los anuncios futuros se ponen a 0. Las redes con calendario no guardaron pesos: sus cifras se retiran."""
import ev,red,numpy as np
Z1={k:v for k,v in np.load('/tmp/w/ctx/v1/filas_B.npz').items()};Z2=red.carga('B')
def reg(k,tapa):
    Z=Z1;tr,va,te=red.partes(Z,k,'2004-01-01');tr=tr|va;mu,sd=red.norma(Z['X'][tr],82);c=red.VAR['TODOS'][0]
    def z(m,t):
        X=(Z2 if t else Z1)['X'][m][:,-1][:,c];F=Z1['fut'][m].copy()
        if t:F[:,:,8:]=0
        return np.concatenate([np.clip((X-mu[c])/sd[c],-6,6),F.reshape(m.sum(),-1),np.ones((m.sum(),1))],1)
    A,B=z(tr,False),z(te,tapa);Y=Z['y'][tr]/Z['sc'][tr][:,None];o=np.zeros((len(B),6));fa,fb=Z['f'][tr],Z['f'][te]
    for f in range(4):a=A[fa==f];o[fb==f]=B[fb==f]@np.linalg.solve(a.T@a+.1*len(a)*np.eye(a.shape[1]),a.T@Y[fa==f])
    return o*Z['sc'][te][:,None]
for nom,ks in(('2018–2021',['2018','2019','2020','2021']),('2025–2026',['real'])):
    # dr (tendencia) y referencias no usan calendario
    R=ev.bloque('B',ks,'largo',['O','O+M'],[1,2,3,4,5]);y=R['y'];a,b=(np.concatenate([reg(k,t) for k in ks]) for t in(0,1));n=np.full(len(y),5.)
    s=lambda l:100*np.abs(y[:,1:]-l[:,:1]-R['dr']);om=100*np.abs(y[:,1:]-R['q_O+M'][:,1:,1]);print(nom,'regresión N + tendencia: con fuga %.4f'%s(a).mean(),'sin fuga %.4f'%s(b).mean(),'| regresión 1–5: con %.4f'%(100*np.abs(y-a)[:,1:]).mean(),'sin %.4f'%(100*np.abs(y-b)[:,1:]).mean(),'| O+M %.4f'%om.mean(),'O+M − sencilla sin fuga',ev.boot(R['D'],[(om-s(b)).sum(1)],[n])[0])
    for f in range(4):
        w=R['f']==f;e=lambda p:100*np.abs(y[w,0]-p[w]);r0=e(0*y[:,0]);print('  VL de N',ev.FN[f],'repetir %.3f'%r0.mean(),'con fuga %.3f'%e(a[:,0]).mean(),'sin fuga %.3f'%e(b[:,0]).mean(),'mejora',ev.boot(R['D'][w],[r0-e(b[:,0])],[np.ones(w.sum())])[0],'dirección %.3f'%((b[w,0]>0)==(y[w,0]>0)).mean())
