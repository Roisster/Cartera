"""Reacción tras cada figura desde que se conoce, frente a la media del fondo, a la red A y a 20 días gemelos en trayectoria."""
from base import *;import detectores as det;import collections
CF=json.load(open(AQUI/'config.json'));F=dict(np.load(W/'np_filas.npz'));P=panel();rng=np.random.default_rng(41);qa=np.load(W/'np_out/A.npz')['q'].mean(0)[...,1]
G={'train':'2004–2017','valid':'2004–2017','historical':'2018–2021','real':'2025–2026'};gr=np.array([G[s] for s in F['split']]);sc=F['sc'];Y=F['Y']*R5   # en σ20 diarias, acumulado
key={(str(p),int(f),int(i)):n for n,(p,f,i) in enumerate(zip(F['per'],F['f'],F['i']))};S=F['P'][:,4:12];Z=(S-S[F['split']=='train'].mean(0))/S[F['split']=='train'].std(0)
act=np.stack([(np.abs(F['pat'].reshape(-1,5,8)[:,j])[:,[0,5,7]].max(1)>0) for j in range(5)],1);EV=[];TODAS=[]
for (p,f),(d,lp) in P.items():
    m,_=det.recorre(lp,CF,False)
    for o in m.todas:
        TODAS.append((p,f,d,o,lp))
        for e in('incompleta','confirmada','falsa'):
            t=o.get('t_'+e)
            if t is None or (p,f,t) not in key:continue
            z={'incompleta':o['sesgo0'],'confirmada':o['sesgo'],'falsa':-o['sesgo']}[e];a=o['anclas'][-1][1];s=max(np.std(np.diff(lp[a-20:a+1])),5e-4)
            EV.append(dict(n=key[p,f,t],fam=o['fam'],suc=e,z=z,retro=z*(lp[a+5]-lp[a])/s if a+5<len(lp) else np.nan))
g0=np.array([(gr==x)&(F['f']==i) for x in('2004–2017','2018–2021','2025–2026') for i in range(4)]);cache={}
def gemelos(n,j):
    if (n,j) not in cache:
        c=np.where((gr==gr[n])&(F['f']==F['f'][n])&~act[:,j]&(np.abs(F['i']-F['i'][n])>10))[0];d=((Z[c]-Z[n])**2).sum(1);cache[n,j]=Y[c[np.argpartition(d,20)[:20]]].mean(0) if len(c)>=40 else None   # sin 40 días libres de la figura no hay gemelos
    return cache[n,j]
media={(x,i):Y[(gr==x)&(F['f']==i)].mean(0) for x in set(gr) for i in range(4)}
# un mismo suceso en varias escalas el mismo día cuenta una vez
U={}
for e in EV:
    if e['z']:U.setdefault((e['n'],e['fam'],e['suc'],e['z']),e)
EV=list(U.values())
sin=len(EV);EV=[e for e in EV if gemelos(e['n'],det.FAM.index(e['fam'])) is not None];sin-=len(EV);print('sucesos',len(EV),'excluidos por falta de gemelos',sin)
for e in EV:
    n=e['n'];j=det.FAM.index(e['fam']);z=e['z'];e.update(g=gr[n],D=str(F['D'][n]),crudo=z*Y[n],media=z*(Y[n]-media[gr[n],int(F['f'][n])]),red=z*(Y[n]-qa[n]*R5),gem=z*(Y[n]-gemelos(n,j)))
def boot(D,x,fechas,n=4000,b=30):
    ix=np.searchsorted(fechas,D);g=len(fechas);a=np.bincount(ix,weights=x,minlength=g);c=np.bincount(ix,minlength=g);A,C=np.r_[a,a],np.r_[c,c];ca,cc=np.r_[0,np.cumsum(A)],np.r_[0,np.cumsum(C)];s=rng.integers(0,g,(n,-(-g//b)));N=(ca[s+b]-ca[s]).sum(1);M=(cc[s+b]-cc[s]).sum(1);r=N[M>0]/M[M>0];q=x.mean();ee=r.std();p=2*(1-__import__('statistics').NormalDist().cdf(abs(q)/max(ee,1e-9)));return q,np.quantile(r,.025),np.quantile(r,.975),p
OUT=[];per=['2004–2017','2018–2021','2025–2026']
for g in per:
    fe=np.unique(F['D'][gr==g]);T=[]
    for fam in det.FAM:
        for suc in('incompleta','confirmada','falsa'):
            for z in(1,-1):
                E=[e for e in EV if e['g']==g and e['fam']==fam and e['suc']==suc and e['z']==z]
                if len(E)<10:continue
                D=np.array([e['D'] for e in E]);r=dict(periodo=g,familia=fam,suceso=suc,sentido='alcista' if z>0 else 'bajista',n=len(E))
                for k in('crudo','media','red','gem'):
                    x=np.array([e[k][4] for e in E]);q,a,b,p=boot(D,x,fe);r[k+'5']=round(float(q),3)
                    if k=='gem':r.update(ic=[round(float(a),3),round(float(b),3)],p=float(p),acierto=round(float((x>0).mean()),3),gem_1a5=np.mean([e['gem'] for e in E],0).round(3).tolist())
                q=np.array([e['retro'] for e in E]);r['retro5']=round(float(np.nanmean(q)),3) if fam!='consolidacion' else None;T.append(r)
    T.sort(key=lambda r:r['p']);k=len(T);h=0
    for i,r in enumerate(T):h=max(h,min(1,r['p']*(k-i)));r['holm']=round(h,4)
    b=1
    for i in range(k-1,-1,-1):b=min(b,T[i]['p']*k/(i+1));T[i]['fdr']=round(b,4)
    OUT+=T;print('\n##',g,k,'pruebas');[print({a:(round(v,4) if isinstance(v,float) else v) for a,v in r.items() if a!='periodo'}) for r in T[:7]]
m={}
for r in OUT:m.setdefault((r['familia'],r['suceso'],r['sentido']),{})[r['periodo']]=r
firmes=[k for k,v in m.items() if len(v)==3 and v[per[0]]['holm']<.05 and all(v[q]['p']<.05 and np.sign(v[q]['gem5'])==np.sign(v[per[0]]['gem5']) for q in per[1:])];mism=[k for k,v in m.items() if len(v)==3 and len({np.sign(v[q]['gem5']) for q in per})==1];tres=[k for k,v in m.items() if len(v)==3]
print('\ncon datos en los tres periodos',len(tres),'mismo signo en los tres',len(mism),'(azar: %.1f)'%(len(tres)/4),'repetidas',firmes)
A=[e for e in EV if e['fam']!='consolidacion' and e['suc']=='incompleta'];res={'retro_incompletas':[round(float(np.nanmean([e['retro'] for e in A])),3),round(float(np.mean([e['crudo'][4] for e in A])),3),len(A)]};A=[e for e in EV if e['fam']!='consolidacion' and e['suc']=='confirmada'];res['retro_confirmadas']=[round(float(np.nanmean([e['retro'] for e in A])),3),round(float(np.mean([e['crudo'][4] for e in A])),3),len(A)];print('desde el giro (retrospectivo) / desde que se conoce, σ:',res)
json.dump(dict(tabla=OUT,resumen=dict(tres=len(tres),mismo_signo=len(mism),firmes=firmes,**res)),open(W/'np_out/reaccion.json','w'),ensure_ascii=False,indent=1)
if 1:
    c=['id,panel,fondo,familia,tipo,escala,estado_final,sesgo_inicial,sesgo_rotura,fuerza,altura_sigma,inicio,dato_que_la_completa,disponible_desde,rotura_dato,rotura_disponible_desde,falsa_dato,falsa_disponible_desde,anclajes(tipo|fecha del giro|log VL|fecha en que se conoce),linea_techo(pendiente|corte),linea_suelo(pendiente|corte)'];fe=lambda d,t:(d[t],siguiente(d[t])) if t is not None else ('','')
    for p,f,d,o,lp in TODAS:c.append(','.join(map(str,[f"{p}{f}-{o['id']}",p,FN[f],o['fam'],o['sub'],o['esc'],o['estado'],o['sesgo0'],o['sesgo'] if 't_confirmada' in o else '',o['fuerza'],round(o['alto'],3),d[int(o['t0'])],*fe(d,o['t_nace']),*fe(d,o.get('t_confirmada')),*fe(d,o.get('t_falsa')),';'.join(f"{'máx' if a[0]>0 else 'mín'}|{d[a[1]]}|{a[2]:.6f}|{d[a[3]]}" for a in o['anclas']),f"{o['sup'][0]:.8f}|{o['sup'][1]:.6f}",f"{o['inf'][0]:.8f}|{o['inf'][1]:.6f}"])))
    open(W/'np_out/detecciones.csv','w').write('\n'.join(c)+'\n');print('detecciones',len(c)-1)
