"""Corrección tras la auditoría de ChatGPT (30/12/2026). No cambia detectores, umbrales ni modelos.
1) Placebo rehecho con series sintéticas independientes. 2) Sesiones 2–5 y 3–5. 3) Figuras que nacen ya fuera de su línea."""
import contextlib,io
from red import *;import filas,detectores as det,evalua_ic as ev
with contextlib.redirect_stdout(io.StringIO()):import reaccion as rx
F=dict(np.load(W/'np_filas.npz'));P=panel();CF=filas.CF;M=json.load(open(W/'modelos_reg.json'));s5=F['sc'][:,None]*R5;y=F['Y']*s5;OUT={}
def sintetica(n,c,g):
    """GARCH(1,1) gaussiano con parámetros de 2004–2014; no usa ningún rendimiento observado"""
    h=c['v0'];r=np.zeros(n)
    for t in range(1,n):e=g.standard_normal()*h**.5;r[t]=(c['mu']+e)/100;h=c['omega']+c['alfa']*e*e+c['beta']*h
    return np.cumsum(r)
if __name__=='__main__':
    # 1. placebo
    for n,s in enumerate((1,2,3)):
        X={k:np.array(det.recorre(sintetica(len(d),M['garch']['p'][k[1]],np.random.default_rng([2027,s,k[1],k[0]=='C'])),CF)[1]) for k,(d,_) in P.items()};F['sin%d'%s]=np.stack([X[str(p),int(f)][i] for p,f,i in zip(F['per'],F['f'],F['i'])]);BL['S%d'%s]=['P','sin%d'%s];(W/f'np_out/S{s}.npz').exists() or corre('S%d'%s,F)
    pin=lambda v:(lambda q:np.maximum(Q*(e:=100*(y[...,None]-q)),(Q-1)*e).mean(2))(np.load(W/f'np_out/{v}.npz')['q'].mean(0)*s5[...,None]);p={v:pin(v) for v in('A','B','C2','D0','D')};p['S']=np.mean([pin('S%d'%s) for s in(1,2,3)],0)
    for nom,s in(('2018–2021','historical'),('2025–2026','real')):
        m=F['split']==s;w=ev.pesos(F['D'][m]);OUT[nom]={'pinball_placebo_sintetico':round(float(p['S'][m].mean()),5)}
        for a,b in(('B','A'),('B','S'),('B','C2'),('D','D0'),('S','A')):OUT[nom][a+'−'+b]={x:ev.ic(w,(p[a]-p[b])[m][:,j:]) for x,j in(('1–5',0),('2–5',1),('3–5',2))}
        print(nom,json.dumps(OUT[nom],ensure_ascii=False))
    # 3. nacen rotas
    ro={}
    for p_,f,d,o,lp in rx.TODAS:
        t=o['t_nace'];sg=max(np.std(np.diff(lp[t-60:t+1])),3e-4);u=lp[t]>det.en(o['sup'],t)+.5*sg;b=lp[t]<det.en(o['inf'],t)-.5*sg;ro[p_,f,o['id']]='arriba' if u else 'abajo' if b else ''
    k=[x for x in ro.values() if x];print('nacen fuera de su línea',len(k),'de',len(ro),{f:sum(bool(ro[a,b,o['id']]) for a,b,_,o,_ in rx.TODAS if o['fam']==f) for f in det.FAM});ej=[(FN[f],o['sub'],d[o['t_nace']],ro[p_,f,o['id']],d[o['t_confirmada']] if 't_confirmada' in o else o['estado']) for p_,f,d,o,_ in rx.TODAS if f==0 and d[o['t_nace']]=='2004-07-02'];print('caso del auditor',ej)
    OUT['nacen_rotas']=dict(n=len(k),total=len(ro))
    # reacción con y sin ellas, y descontando las sesiones 1 y 2
    N={};
    for p_,f,d,o,lp in rx.TODAS:
        for e in('incompleta','confirmada','falsa'):
            t=o.get('t_'+e);z={'incompleta':o['sesgo0'],'confirmada':o['sesgo'],'falsa':-o['sesgo']}[e] if t is not None else 0
            if t is None or not z or (p_,f,t) not in rx.key:continue
            N.setdefault((rx.key[p_,f,t],o['fam'],e,z),[]).append(bool(ro[p_,f,o['id']]))
    T=[]
    for g in rx.per:
        fe=np.unique(F['D'][rx.gr==g])
        for suc in('incompleta','confirmada','falsa'):
            for cual in('todas','sin nacidas rotas','solo nacidas rotas'):
                E=[e for e in rx.EV if e['g']==g and e['suc']==suc];rot=[all(N[e['n'],e['fam'],suc,e['z']]) for e in E];alg=[any(N[e['n'],e['fam'],suc,e['z']]) for e in E];E=[e for e,a,b in zip(E,rot,alg) if cual=='todas' or (cual[:3]=='sin' and not b) or (cual[:4]=='solo' and a)]
                if len(E)<10:continue
                D=np.array([e['D'] for e in E]);r=dict(periodo=g,suceso=suc,grupo=cual,n=len(E))
                for x,h in(('1–5',None),('2–5',0),('3–5',1)):q=rx.boot(D,np.array([e['gem'][4]-(0 if h is None else e['gem'][h]) for e in E]),fe);r[x]=[round(float(v),3) for v in q]
                T.append(r);print(r)
    OUT['reaccion_conjunta']=T
    # 64 pruebas repetidas a 2–5 y 3–5, sin las nacidas rotas; Holm por periodo
    G=[]
    for h,x in((None,'1–5'),(0,'2–5'),(1,'3–5')):
        for g in rx.per:
            fe=np.unique(F['D'][rx.gr==g]);L=[]
            for fam in det.FAM:
                for suc in('incompleta','confirmada','falsa'):
                    for z in(1,-1):
                        E=[e for e in rx.EV if (e['g'],e['fam'],e['suc'],e['z'])==(g,fam,suc,z) and not any(N[e['n'],fam,suc,z])]
                        if len(E)>=10:q=rx.boot(np.array([e['D'] for e in E]),np.array([e['gem'][4]-(0 if h is None else e['gem'][h]) for e in E]),fe);L.append((q[3],fam,suc,z,len(E),round(float(q[0]),3)))
            L.sort();c=0
            for i,q in enumerate(L):c=max(c,min(1,q[0]*(len(L)-i)));G.append(dict(ventana=x,periodo=g,familia=q[1],suceso=q[2],sentido=q[3],n=q[4],efecto=q[5],p=float(q[0]),holm=c))
    OUT['pruebas']=G;[print(x,'pruebas',sum(r['ventana']==x for r in G),'Holm mínimo',round(min(r['holm'] for r in G if r['ventana']==x),3),'p mínimo',round(min(r['p'] for r in G if r['ventana']==x),4)) for x in('1–5','2–5','3–5')]
    # retrospectiva, sin nacidas rotas
    for suc in('incompleta','confirmada'):
        E=[e for e in rx.EV if e['suc']==suc and e['fam']!='consolidacion' and not any(N[e['n'],e['fam'],suc,e['z']])];OUT['retro_'+suc]=[round(float(np.nanmean([e['retro'] for e in E])),3),*[round(float(np.mean([e['crudo'][4]-(0 if h is None else e['crudo'][h]) for e in E])),3) for h in(None,0,1)],len(E)];print('desde el giro / 1–5 / 2–5 / 3–5 desde el VL que la completa',suc,OUT['retro_'+suc])
    c=open(W/'np_out/detecciones.csv').read().splitlines();h=c[0].replace('disponible_desde','siguiente_laborable_estimado');R=[h+',nace_fuera_de_linea,uso'];
    for l in c[1:]:
        i,pf=l.split(',')[0].split('-')[1],l.split('-')[0];z=ro[pf[0],int(pf[1]),int(i)];R.append(l+f",{z or 'no'},{'ya rota al completarse: no es anticipación' if z else 'sin romper al completarse'}")
    open(W/'np_out/detecciones_v2.csv','w').write('\n'.join(R)+'\n');json.dump(OUT,open(W/'np_out/correccion.json','w'),ensure_ascii=False,indent=1)
