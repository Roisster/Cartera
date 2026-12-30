"""Correcciones de canales del titular (cortes 22–23/12/2026, revisión 25/12/2026) frente a lo que el detector conocía entonces."""
from base import *;import detectores as det
CF=json.load(open(AQUI/'config.json'));P=panel();F=np.load(W/'np_filas.npz');R=json.load(open(sys.argv[1]));REV='2026-12-25';print('orígenes evaluados con fecha ≥',REV,':',int((F['D']>=REV).sum()),'| último objetivo del panel',max(P['C',f][0][-1] for f in range(4)))
for f,r in enumerate(R):
    d,lp=P['C',f];m,_=det.recorre(lp,CF,False);C=[o for o in m.todas if o['fam']=='canal' and d[o['t_nace']]>='2026-09'];q=r.get('future') or [];s=[x[2] for x in q] or r.get('rejected',[]);G=[sorted({d[a[1]] for a in g.P if d[a[1]] in s}) for g in m.g]
    print(FN[f],'corte',r['cut'],'| anclas','aceptadas' if q else 'rechazadas' if s else 'solo canal largo',s,'| giros que el detector reconoce por escala',G,'| canales propios desde septiembre',[(o['sub'],[d[a[1]] for a in o['anclas']],'conocido',siguiente(d[o['t_nace']]),o['estado']) for o in C])
