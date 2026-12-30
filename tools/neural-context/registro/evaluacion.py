"""Qué puntúa y cómo se decide. Solo cuenta lo sellado fuera, con VL leídos de la ficha oficial, y por separado para cada versión. Sin aprobación del titular contrastada desde fuera, es simulación."""
import math
import numpy as np
from modelo import FONDOS,MODELOS,H,F,limite
MIN=2;MIRADAS=((250,.01),(500,.04));BLOQUE=25;REF=('ewma','garch','tipica');Q=(.1,.5,.9);REPS=10000
T975={9:{.01:3.24984,.01/3:3.95422},19:{.04:2.20470,.04/3:2.72880}}      # t de Student a dos colas, 1−α/2
def notas(e,h,v):
    y=math.log(v/e['base']);o={}
    for k in MODELOS:
        q=e['q'][k][h-1];o[k]=dict(pinball=100*sum(max(a*(y-b),(a-1)*(y-b)) for a,b in zip(Q,q))/3,mae=100*abs(y-q[1]),cobertura=float(q[0]<=y<=q[2]),bajo=float(y<q[0]),sobre=float(y>q[2]))
        if k in e['p']:o[k]['brier']=(e['p'][k][h-1]-(y>0))**2
    return o
def celdas(S,e):
    """estado de cada sesión de una emisión: evaluable, pendiente o el motivo por el que no puntúa"""
    t=[x['hora'] for x in S.sellos if x['n']>=e['n'] and e['cohorte'] in x['cohortes']];t=min(t) if t else None;f,X=e['fondo'],e['cohorte'];r=[]      # solo sellos de una autoridad admitida por la versión de la emisión
    for z in e['sesiones']:
        a=z['fecha'];ant=[x['fecha'] for x in e['sesiones'] if x['fecha']<=a];v=S.primero(f,a,X)
        if e['n']<S.reales.get(e['cohorte'],-1):c='anterior a la aprobación'
        elif t is None:c='sin sello externo'
        elif t>=limite(a).strftime('%Y-%m-%dT%H:%M:%SZ'):c='sellada tarde'
        elif e['sin_origen'] or X in S.reales and any(k not in S.reales for k in e['origenes']):c='entrada sin origen comprobado'
        elif any(S.cerrado(f,x,X) for x in ant):c='anulada: día sin VL'
        elif any(S.primero(f,x,X) for x in e['faltan']):c='faltaba un VL al emitir'
        elif any(not S.cerrado(f,x,X) for x in e['faltan']):c='pendiente: hueco sin aclarar'
        elif v is None:c='pendiente'
        elif any(S.primero(f,x,X) is None for x in ant):c='pendiente: hueco sin aclarar'
        else:c='evaluable'
        r.append((z['h'],c,notas(e,z['h'],v['vl']) if c=='evaluable' else None))
    return t,r
def fechas(S,cohorte):
    """agrupa por día UTC del sello. Fecha completa: los 4 fondos, sin pendientes y con al menos MIN sesiones evaluables cada uno"""
    G={};L=[]
    for e in S.emis:
        if e['cohorte']!=cohorte:continue
        t,c=celdas(S,e);L.append((e,t,c))
        if t:G.setdefault(t[:10],{}).setdefault(e['fondo'],[]).append(c)
    o={}
    for d,x in G.items():
        x={f:c[0] for f,c in x.items()}      # si un fondo tiene dos emisiones con el mismo día de sello, vale la primera
        if set(x)!=set(FONDOS):o[d]=('sin los cuatro fondos',x)
        elif any(c[1].startswith('pendiente') for v in x.values() for c in v):o[d]=('pendiente',x)
        else:o[d]=('completa' if all(sum(c[1]=='evaluable' for c in v)>=MIN for v in x.values()) else 'sesiones insuficientes',x)
    return dict(sorted(o.items())),L
def media(x,m,k):return float(np.mean([np.mean([c[2][k][m] for c in v if c[1]=='evaluable']) for v in x.values()]))
def intervalo(d,a):
    """media, intervalo t con medias de bloques contiguos de 25 fechas e intervalo por remuestreo conjunto de bloques"""
    d=np.asarray(d,float);n=len(d);k=n//BLOQUE;m=d.reshape(k,BLOQUE).mean(1);e=m.std(ddof=1)/k**.5;q=T975[k-1][a]*e;g=np.random.default_rng(3630);i=(g.integers(0,n,(REPS,k))[:,:,None]+np.arange(BLOQUE))%n;b=np.quantile(d[i].mean((1,2)),[a/2,1-a/2])
    return dict(media=round(float(d.mean()),6),t=[round(float(d.mean()-q),6),round(float(d.mean()+q),6)],remuestreo=[round(float(x),6) for x in b])
def decide(S,cohorte):
    """None si aún no toca. Usa siempre las primeras 250 (o 500) fechas completas y no salta fechas pendientes anteriores"""
    ya=[d for d in S.dec if d['cohorte']==cohorte]
    if len(ya)>=2 or ya and ya[-1]['resultado']!='continúa':return None
    n,a=MIRADAS[len(ya)];o,_=fechas(S,cohorte);c=[d for d,(t,_) in o.items() if t=='completa'][:n]
    if len(c)<n or any(t=='pendiente' and d<c[-1] for d,(t,_) in o.items()):return None
    if ya and c[:MIRADAS[0][0]]!=ya[0]['fechas']:return dict(cohorte=cohorte,mirada=n,fechas=c,resultado='nula: han cambiado las fechas de la primera mirada')
    X=[o[d][1] for d in c];r={};pierde=False
    for k in REF:
        d=[media(x,'pinball','precio')-media(x,'pinball',k) for x in X];r[k]=intervalo(d,a);pierde|=intervalo(d,a/3)['t'][0]>0
    cob=float(np.mean([media(x,'cobertura','precio') for x in X]));gana=all(max(v['t'][1],v['remuestreo'][1])<0 for v in r.values()) and .75<=cob<=.85
    return dict(cohorte=cohorte,mirada=n,alfa=a,fechas=c,diferencia_pinball=r,cobertura=round(cob,6),resultado='retirar' if pierde else 'seguir' if gana else 'continúa' if n<MIRADAS[-1][0] else 'retirar')
def resume(S,c):
    o,L=fechas(S,c['id']);real=c['id'] in S.reales;D=[d for d in S.dec if d['cohorte']==c['id']];ok=[d for d in D if real and set(d['aprobaciones'])<=set(S.reales)];cu=lambda x:{k:x.count(k) for k in sorted(set(x))};es=[z[1] for _,_,r in L for z in r];X=[x for t,x in o.values() if t=='completa'];T=[]
    for f in FONDOS:
        for h in range(1,H+1):
            y=[z[2] for x in X for z in x[f] if z[0]==h and z[1]=='evaluable']
            for k in MODELOS:
                if y:T.append(dict(fondo=f,h=h,modelo=k,n=len(y),**{m:round(float(np.mean([a[k][m] for a in y])),5) for m in y[0][k]}))
    n=sum(t=='completa' for t,_ in o.values());p=next((m for m,_ in MIRADAS if n<m),None)
    return dict(modo='PRODUCCIÓN' if real else 'SIMULACIÓN: no vale para decidir',cohorte=c['id'],artefactos=c['artefactos'],aprobacion=S.aprob.get(c['id'],(0,None))[1],motivo=c['motivo'],emisiones=len(L),sesiones=cu(es),fechas=cu([t for t,_ in o.values()]),fechas_completas=n if real else 0,fechas_simuladas=0 if real else n,faltan_para_la_mirada=(p-n if p else 0) if real else MIRADAS[0][0],origenes_saltados=sum(len(e['saltados']) for e,_,_ in L),reaperturas=len(S.reab),decisiones=ok,decisiones_sin_aprobacion_contrastada=len(D)-len(ok),aviso='Tablas descriptivas: solo decide «decidir» a las 250 y 500 fechas, y solo en producción.',**{'casillas' if real else 'casillas_simuladas':T})
