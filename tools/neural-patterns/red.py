"""Misma red, pérdida, optimizador, semillas y parada que la red de precio congelada (train.py de NEURAL-CONTEXT). Solo cambian las entradas.
python red.py VARIANTE [semillas] · escribe pesos y predicciones"""
import os
for k in('OPENBLAS_NUM_THREADS','OMP_NUM_THREADS'):os.environ[k]='1'
import re;from base import *
src=(W/'gpt3/train.py').read_text();ns={'np':np,'N':5,'H':24,'Q':np.array([.1,.5,.9],dtype=np.float32)}
exec(src[src.index('def sigmoid'):src.index('def prepare')],ns);init,forward,calc=ns['init'],ns['forward'],ns['calc'];SEEDS=[71,149,311];EPOCHS=25
BL={'A':['P'],'B':['P','pat'],'C1':['P0','pat'],'C2':['P','est'],'C3a':['P','pla1'],'C3b':['P','pla2'],'C3c':['P','pla3'],'D0':['P','mk'],'D':['P','mk','pat']}
def entradas(F,v):return np.concatenate([F['P'][:,:4] if b=='P0' else F[b] for b in BL[v]],1).astype(np.float32)
def entrena(X,Y,sp,seed):
    tr,va=sp=='train',sp=='valid';mu=X[tr].mean(0);sd=np.maximum(X[tr].std(0),1e-5);Z=np.clip((X-mu)/sd,-6,6);A,Ya,V,Yv=Z[tr],Y[tr],Z[va],Y[va];w=init(X.shape[1],seed);rng=np.random.default_rng(seed);v={k:np.zeros_like(x) for k,x in w.items()};m={k:np.zeros_like(x) for k,x in w.items()};step=0;bv=9e9
    for ep in range(1,EPOCHS+1):
        o=rng.permutation(len(A))
        for j in range(0,len(o),256):
            z=o[j:j+256];_,gg=calc(w,A[z],Ya[z],True);step+=1
            for k in w:
                g=gg[k]+(.0005*w[k] if k.startswith('W') else 0.);m[k]=.9*m[k]+.1*g;v[k]=.999*v[k]+.001*g**2;w[k]-=.001*(m[k]/(1-.9**step))/(np.sqrt(v[k]/(1-.999**step))+1e-8)
        x=calc(w,V,Yv)
        if x<bv:bv=x;best={k:a.copy() for k,a in w.items()};be=ep
    q,p=forward(best,Z);return best,q,p,bv,be,mu,sd
def corre(v,F,seeds=SEEDS,Y=None,tag=''):
    X=entradas(F,v);Y=(F['Y'] if Y is None else Y).astype(np.float32);R=[entrena(X,Y,F['split'],s) for s in seeds];os.makedirs(W/'np_out',exist_ok=True)
    np.savez_compressed(W/f'np_out/{v}{tag}.npz',q=np.stack([r[1] for r in R]),p=np.stack([r[2] for r in R]),val=[r[3] for r in R],be=[r[4] for r in R])
    json.dump(dict(variante=v,entradas=BL[v],mean=R[0][5].tolist(),std=R[0][6].tolist(),miembros=[dict(seed=s,best_epoch=r[4],validation=r[3],weights={k:a.tolist() for k,a in r[0].items()}) for s,r in zip(seeds,R)]),open(W/f'np_out/{v}{tag}.json','w'))
    print(v+tag,X.shape[1],'épocas',[r[4] for r in R],'validación',round(float(np.mean([r[3] for r in R])),6),flush=True)
if __name__=='__main__':
    F=dict(np.load(W/'np_filas.npz'))
    for v in sys.argv[1].split(','):
        if len(sys.argv)>2:corre(v,F,[int(x) for x in sys.argv[2].split(',')],tag='_10')
        else:corre(v,F)
