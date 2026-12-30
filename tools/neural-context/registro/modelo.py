"""Modelos congelados, calendario y límites del registro. Sin dependencias del resto: cada versión se archiva y se vuelve a ejecutar al verificar."""
import sys,json,math,datetime as dt,pathlib
import numpy as np
AQUI=pathlib.Path(__file__).parent;FONDOS=['World','Emergentes','Small-Cap','Global Bond'];MODELOS=['precio','red01','ewma','garch','tipica'];H=5;VENTANA=260;R=np.sqrt(np.arange(1,H+1));UTC=dt.timezone.utc;F=dt.date.fromisoformat
class Rechazo(Exception):pass
def exige(c,m):
    if not c:raise Rechazo(m)
# ---------- calendario civil (se calcula, no se consulta)
def pascua(y):
    a=y%19;b,c=divmod(y,100);d,e=divmod(b,4);f=(b+8)//25;g=(b-f+1)//3;h=(19*a+b-d-g+15)%30;i,k=divmod(c,4);l=(32+2*e+2*i-h-k)%7;m=(a+11*h+22*l)//451;return dt.date(y,(h+l-7*m+114)//31,(h+l-7*m+114)%31+1)
def habil(d):return d.weekday()<5 and (d.month,d.day) not in((1,1),(12,25)) and d!=pascua(d.year)-dt.timedelta(2)
def objetivos(D,cerrados=()):
    """las 5 sesiones siguientes: calendario oficial del fondo si está archivado; si no, el civil"""
    r=[];x=F(D)
    while len(r)<H:
        x+=dt.timedelta(1)
        if habil(x) and x.isoformat() not in cerrados:r.append(x.isoformat())
    return r
def limite(fecha):
    """hora máxima del sello externo: 23:00 UTC del día anterior (abre Sídney)"""
    return dt.datetime.combine(F(fecha),dt.time(0),UTC)-dt.timedelta(hours=1)
# ---------- modelos congelados
sg=lambda x:1/(1+np.exp(-np.clip(x,-30,30)));sp=lambda x:np.logaddexp(x,0)
def red_precio(M,S,f):
    x=np.r_[np.eye(4)[f],S[-1],S[-4:].mean(0),S[-12:].mean(0),S.mean(0)];x=np.clip((x-M['mean'])/np.array(M['std']),-6,6);o=[];P=[]
    for m in M['miembros']:
        w={k:np.array(v) for k,v in m.items()};z=2*x*sg(x*w['Wg']+w['bg']);a=np.tanh(z@w['W1']+w['b1']);r=((a+.5*np.tanh(a@w['W2']+w['b2']))@w['W3']+w['b3']).reshape(H,4);o.append(np.stack([r[:,0]-sp(r[:,1]),r[:,0],r[:,0]+sp(r[:,2])],1));P.append(sg(r[:,3]))
    return np.mean(o,0),np.mean(P,0)
def red01(M,S,f):
    w={k:np.array(v) for k,v in M['weights'].items()};X=np.clip((S-M['mean'])/np.array(M['std']),-7,7);a=X@w['vs']+w['vb'];a=np.exp(a-a.max(1,keepdims=True));x=np.c_[X*(a/a.sum(1,keepdims=True))*8,np.tile(np.eye(4)[f],(24,1))];n=len(w['lb'])//4;h=np.zeros(n);c=h;L=[]
    for t in range(24):a=np.r_[x[t],h]@w['l']+w['lb'];i,g,o=sg(a[:3*n]).reshape(3,n);c=g*c+i*np.tanh(a[3*n:]);h=o*np.tanh(c);L.append(h)
    L=np.array(L);a=L@w['a']/n**.5;a=np.exp(a-a.max(0));u=np.r_[L[-1],((a/a.sum(0)).T@L).ravel()];r=((u*sg(u@w['g']+w['gb']))@w['o']+w['ob']).reshape(-1,3)[:H];return np.stack([r[:,0]-sp(r[:,1]),r[:,0],r[:,0]+sp(r[:,2])],1)
def predice(M,vl,f):
    """vl: los últimos VENTANA valores conocidos. Devuelve los cuantiles [sesión][Q10,Q50,Q90] del cambio logarítmico y la probabilidad de subida (solo donde es propia del modelo)"""
    exige(len(vl)==VENTANA,f'hacen falta {VENTANA} VL');l=np.log(np.array(vl,float));r=np.diff(l,prepend=l[0]);n=len(l);S=[]
    for i in range(n-24,n):S.append([r[i],l[i]-l[i-5],l[i]-l[i-15],l[i]-l[i-30],l[i]-l[i-60],max(np.std(r[i-19:i+1]),.0005),np.std(r[i-59:i+1]),l[i]-l[i-59:i+1].max()])
    S=np.array(S);s=S[-1,5]*R[:,None];u,pr=red_precio(M['precio'],S,f);o={'precio':u*s,'red01':red01(M['red01'],S,f)*s,'tipica':np.array(M['tipica'][f])*s};v=np.var(r[1:21])
    for x in r[21:]:v=M['ewma']['lambda']*v+(1-M['ewma']['lambda'])*x*x
    o['ewma']=np.array(M['ewma']['q'][f])*max(v**.5,1e-5)*R[:,None];g=M['garch']['p'][f];w,a,b,mu,h=(g[k] for k in('omega','alfa','beta','mu','v0'))
    for x in r[1:]:h=w+a*(100*x-mu)**2+b*h
    p=a+b;lr=w/(1-p);o['garch']=np.array(M['garch']['q'][f])*(np.sqrt(np.cumsum(lr+(h-lr)*p**np.arange(H)))/100)[:,None]
    q={k:[[round(float(z),10) for z in y] for y in o[k]] for k in MODELOS};valida(q);return q,{'precio':[round(float(z),10) for z in pr],'tipica':[round(float(z),10) for z in M['p_tipica'][f]]}
def valida(q):
    """5 sesiones × 3 cuantiles por modelo, números finitos y en orden. No se reordena nada: si falla, no se emite"""
    exige(isinstance(q,dict) and set(q)==set(MODELOS),'modelos distintos de los previstos')
    for k,a in q.items():
        exige(isinstance(a,(list,tuple)) and len(a)==H and all(isinstance(y,(list,tuple)) and len(y)==3 for y in a),f'{k}: la forma no es 5×3');exige(all(isinstance(z,float) and math.isfinite(z) and abs(z)<1 for y in a for z in y),f'{k}: cuantil no finito o absurdo');exige(all(y[0]<y[1]<y[2] for y in a),f'{k}: cuantiles desordenados')
def fila(M,fichas,x):
    """emisión completa a partir de {fondo, fechas, vl}; es lo que se rehace al verificar"""
    f=x['fondo'];q,p=predice(M,x['vl'],FONDOS.index(f));c=(fichas[f]['calendario'] or {}).get('cerrados',());return dict(q=q,p=p,sesiones=[dict(h=h+1,fecha=d) for h,d in enumerate(objetivos(x['fechas'][-1],c))])
if __name__=='__main__':      # se ejecuta la copia archivada: entra JSON, sale JSON
    M=json.loads((AQUI/'modelos.json').read_text());G=json.loads((AQUI/'fondos.json').read_text());json.dump([fila(M,G,x) for x in json.load(sys.stdin)],sys.stdout)
