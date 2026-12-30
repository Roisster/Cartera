"""Ejemplos reales elegidos por regla, no a mano: por familia, la confirmada más reciente que aguantó y la falsa rotura más reciente
(escalas media y larga; al menos 10 sesiones posteriores). Hueco = giro el día que ocurrió; línea vertical = día en que se conoce."""
from base import *;import detectores as det,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
CF=json.load(open(AQUI/'config.json'));P=panel();plt.rcParams.update({'font.family':'DejaVu Sans','font.size':8.5});INK,MUT,AZ,NA='#0b0b0b','#52514e','#257de0','#f47230'
T=[]
for (p,f),(d,lp) in P.items():
    for o in det.recorre(lp,CF,False)[0].todas:
        if o['esc']>=1 and 't_confirmada' in o and o['t_confirmada']+10<len(lp):T.append((d[o['t_confirmada']],f,p,o))
T.sort(key=lambda x:x[0]);fig,ax=plt.subplots(4,2,figsize=(11,13.5),facecolor='#fcfcfb');L=[]
for r,(fam,nom) in enumerate((('hch','Hombro-cabeza-hombro'),('doble','Doble techo o suelo'),('triangulo','Triángulo'),('canal','Canal'))):
    for c,falsa in enumerate((False,True)):
        _,f,p,o=[x for x in T if x[3]['fam']==fam and ('t_falsa' in x[3])==falsa][-1];d,lp=P[p,f];a,n,b=o['anclas'],o['t_nace'],o['t_confirmada'];fin=o.get('t_falsa',b);i0=max(0,int(o['t0'])-8);i1=min(len(lp),max(fin,b)+16);x=np.arange(i0,i1);v=np.exp(lp);A=ax[r,c];A.set_facecolor('#fcfcfb')
        A.axvspan(n,b,color=AZ,alpha=.08,lw=0);A.plot(x,v[i0:i1],color=INK,lw=1.4);k=np.arange(int(o['t0']),fin+1)
        for l in(o['sup'],o['inf']):A.plot(k,np.exp(l[0]*k+l[1]),color=MUT,lw=1,ls=(0,(4,3)))
        A.plot([q[1] for q in a],[v[q[1]] for q in a],'o',ms=7,mfc='#fcfcfb',mec=AZ,mew=1.8);y0,y1=A.get_ylim();h=y1-y0;A.set_ylim(y0-.02*h,y1+.2*h);y1=y1+.19*h
        A.axvline(n,color=AZ,lw=1.4);A.text(n-.4,y1,'se conoce ',ha='right',va='top',color=INK,zorder=9,bbox=dict(fc='#fcfcfb',ec='none',pad=.6));A.axvline(b,color=INK,lw=1.2);A.text(b+.6,y1,'rompe',ha='left',va='top',color=INK,zorder=9,bbox=dict(fc='#fcfcfb',ec='none',pad=.6))
        if falsa:A.axvline(fin,color=NA,lw=1.6);A.text(fin+.4,y1-.09*h,'vuelve: falsa',va='top',color=INK,zorder=9,bbox=dict(fc='#fcfcfb',ec='none',pad=.6))
        z=o['sesgo'];j=b;m=100*(np.exp(lp[j+5]-lp[j])-1);A.set_title(f"{nom} ({dict(hch='normal').get(o['sub'],o['sub'].replace('hch ',''))}) · {FN[f]}\nrotura {'al alza' if z>0 else 'a la baja'} el {d[b]} · 5 sesiones después: {f'{m:+.1f}'.replace('.',',')} %",loc='left',fontsize=9,color=INK)
        tk=np.linspace(i0,i1-1,4).astype(int);A.set_xticks(tk,[d[t] for t in tk]);A.tick_params(colors=MUT,length=0);A.grid(axis='y',color='#e1e0d9',lw=.6);[A.spines[s].set_visible(False) for s in('top','right','left')];A.spines['bottom'].set_color('#c3c2b7')
        L.append(dict(familia=fam,tipo=o['sub'],fondo=FN[f],id=f"{p}{f}-{o['id']}",ultimo_giro=d[a[-1][1]],se_conoce=d[n],disponible_desde=siguiente(d[n]),rotura=d[b],falsa=d[fin] if falsa else '',cambio_5_sesiones_pct=round(float(m),2)))
fig.suptitle('Ejemplos reales, el más reciente de cada clase. Izquierda, rotura que aguantó; derecha, falsa rotura.\nVL en euros. Círculos: giros. Sombreado: figura incompleta, ya conocida pero sin romper.',x=.01,ha='left',fontsize=10.5,color=INK);fig.tight_layout(rect=(0,0,1,.965));fig.savefig(W/'np_out/ejemplos.png',dpi=170);json.dump(L,open(W/'np_out/ejemplos.json','w'),ensure_ascii=False,indent=1)
for q in L:print(q)
