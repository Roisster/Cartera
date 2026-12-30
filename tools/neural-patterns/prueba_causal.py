"""Prefijo, añadido, geometría y control negativo. Sale con error si algo usa datos futuros."""
from base import *;import detectores as det
CF=json.load(open(AQUI/'config.json'));P=panel();rng=np.random.default_rng(7);n=0
foto=lambda m:json.dumps([sorted((o['id'],o['fam'],o['sub'],o['esc'],o['estado'],o['sesgo'],o['anclas'],o['fuerza']) for o in m.todas),m.ev,m.entradas()],sort_keys=True)
class Centrado(det.Motor):
    """control negativo: giros centrados de 3 sesiones a cada lado, fechados sin retraso"""
    def carga(s,lp):s.full=lp;return s
    def entradas(s):t=len(s.p)-1;w=s.full[max(0,t-3):t+4];return [float(s.p[t]==max(w)),float(s.p[t]==min(w))]
def corre(C,lp,cortes):
    m=C(CF);
    if C is Centrado:m.carga(lp)
    o={}
    for t,p in enumerate(lp):
        m.paso(p)
        if t in cortes:o[t]=foto(m)
    return o
def ensayo(C):
    mal=0;n=0
    for k,(d,lp) in P.items():
        cs=sorted(rng.choice(np.arange(90,len(lp)-1),12,replace=False).tolist());O=corre(C,lp,cs)
        for t in cs:
            a=corre(C,lp[:t+1],[t])[t];z=lp.copy();z[t+1:]=z[t]+np.cumsum(rng.normal(0,.03,len(z)-t-1));b=corre(C,z[:t+40],[t])[t];mal+=(a!=O[t])+(b!=O[t]);n+=2
    return mal,n
if __name__=='__main__':
    m,n=ensayo(det.Motor);print('causal: prefijo y añadido',n,'comparaciones,',m,'diferencias');assert m==0
    m2,n2=ensayo(Centrado);print('control negativo (giros centrados):',m2,'diferencias de',n2,'-> la prueba',"detecta la fuga" if m2 else "NO detecta");assert m2>0
    # todo giro se conoce después de ocurrir y toda figura después de su último giro
    for k,(d,lp) in P.items():
        M,_=det.recorre(lp,CF,False)
        for o in M.todas:
            assert all(a[1]<=a[3]<=o['t_nace'] for a in o['anclas']);assert o['fam']=='consolidacion' or all(a[1]<a[3] for a in o['anclas']);assert all(abs(a[2]-lp[a[1]])<1e-12 for a in o['anclas']);t=[o.get('t_'+e) for e in('incompleta','confirmada','falsa')];t=[x for x in t if x is not None];assert t==sorted(set(t))
    print('anclajes: precio exacto y disponibilidad posterior al giro en todas las detecciones')
    # figuras dibujadas a mano: se reconocen y solo después de la rotura quedan confirmadas
    def dibuja(pts,ruido=.0004):
        g=np.random.default_rng(1);b=np.cumsum(g.choice([-1,1],90)*.004);b-=b[-1];x=[b]
        for (a,h) in pts:x.append(np.linspace(x[-1][-1],h,a+1)[1:]+g.normal(0,ruido,a))
        return np.concatenate(x)
    casos={'hch':[(12,.08),(8,.045),(10,.13),(10,.045),(8,.082),(14,-.02)],'hch invertido':[(12,-.08),(8,-.045),(10,-.13),(10,-.045),(8,-.082),(14,.02)],'techo':[(14,.10),(8,.05),(8,.099),(14,-.02)],'suelo':[(14,-.10),(8,-.05),(8,-.099),(14,.02)],'simétrico':[(14,.12),(10,.02),(8,.095),(7,.045),(5,.078),(6,.12)],'alcista':[(12,.06),(8,.02),(12,.10),(8,.06),(12,.14),(8,.10),(16,.0)]}
    for q,pts in casos.items():
        x=dibuja(pts);M,_=det.recorre(x,CF,False);o=[a for a in M.todas if a['sub']==q and a['t_nace']>100];c=[a for a in o if 't_confirmada' in a];print(f'dibujo {q}:',len(o),'detectada(s)',[(a['t_nace'],a.get('t_confirmada'),a['estado']) for a in o]);assert o and c
    print('PASA')
