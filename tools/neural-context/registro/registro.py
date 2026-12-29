"""Registro prospectivo sellado de NEURAL-CONTEXT. BORRADOR: no está activado y la app no lo carga.
Una cadena de sucesos en un archivo .jsonl: cada línea lleva la huella de la anterior y no se modifica nunca. Reglas en PROTOCOLO_REGISTRO.md.
  python registro.py REG iniciar historia.json | vl vl.json | emitir | resolver | cerrado FONDO FECHA | version MOTIVO | verificar [HUELLA] | informe"""
import sys,os,json,hashlib,fcntl,math,datetime as dt,platform,contextlib,pathlib
import numpy as np
AQUI=pathlib.Path(__file__).parent;FONDOS=['World','Emergentes','Small-Cap','Global Bond'];MODELOS=['precio','red01','ewma','garch','tipica'];H=5;VENTANA=260;Q=np.array([.1,.5,.9]);R=np.sqrt(np.arange(1,H+1))
UTC=dt.timezone.utc;F=dt.date.fromisoformat
class Rechazo(Exception):pass
def canon(x):return json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':'),allow_nan=False)
def sha(b):return hashlib.sha256(b if isinstance(b,bytes) else b.encode()).hexdigest()
def exige(c,m):
    if not c:raise Rechazo(m)
# ---------- calendario civil (se calcula, no se consulta)
def pascua(y):
    a=y%19;b,c=divmod(y,100);d,e=divmod(b,4);f=(b+8)//25;g=(b-f+1)//3;h=(19*a+b-d-g+15)%30;i,k=divmod(c,4);l=(32+2*e+2*i-h-k)%7;m=(a+11*h+22*l)//451;return dt.date(y,(h+l-7*m+114)//31,(h+l-7*m+114)%31+1)
def habil(d):return d.weekday()<5 and (d.month,d.day) not in((1,1),(12,25)) and d!=pascua(d.year)-dt.timedelta(2)
def objetivos(D):
    r=[];x=F(D)
    while len(r)<H:
        x+=dt.timedelta(1)
        if habil(x):r.append(x.isoformat())
    return r
def limite(fecha):
    """una sesión solo cuenta como predicción si se emite antes de las 23:00 UTC del día anterior (abre Sídney)"""
    return dt.datetime.combine(F(fecha),dt.time(0),UTC)-dt.timedelta(hours=1)
# ---------- modelos congelados
def modelos():return json.loads((AQUI/'modelos.json').read_text())
sg=lambda x:1/(1+np.exp(-np.clip(x,-30,30)));sp=lambda x:np.logaddexp(x,0)
def red_precio(M,S,f):
    x=np.r_[np.eye(4)[f],S[-1],S[-4:].mean(0),S[-12:].mean(0),S.mean(0)];x=np.clip((x-M['mean'])/np.array(M['std']),-6,6);o=[]
    for m in M['miembros']:
        w={k:np.array(v) for k,v in m.items()};z=2*x*sg(x*w['Wg']+w['bg']);a=np.tanh(z@w['W1']+w['b1']);r=((a+.5*np.tanh(a@w['W2']+w['b2']))@w['W3']+w['b3']).reshape(H,4);o.append(np.stack([r[:,0]-sp(r[:,1]),r[:,0],r[:,0]+sp(r[:,2])],1))
    return np.mean(o,0)
def red01(M,S,f):
    w={k:np.array(v) for k,v in M['weights'].items()};X=np.clip((S-M['mean'])/np.array(M['std']),-7,7);a=X@w['vs']+w['vb'];a=np.exp(a-a.max(1,keepdims=True));x=np.c_[X*(a/a.sum(1,keepdims=True))*8,np.tile(np.eye(4)[f],(24,1))];n=len(w['lb'])//4;h=np.zeros(n);c=h;L=[]
    for t in range(24):a=np.r_[x[t],h]@w['l']+w['lb'];i,g,o=sg(a[:3*n]).reshape(3,n);c=g*c+i*np.tanh(a[3*n:]);h=o*np.tanh(c);L.append(h)
    L=np.array(L);a=L@w['a']/n**.5;a=np.exp(a-a.max(0));u=np.r_[L[-1],((a/a.sum(0)).T@L).ravel()];r=((u*sg(u@w['g']+w['gb']))@w['o']+w['ob']).reshape(-1,3)[:H];return np.stack([r[:,0]-sp(r[:,1]),r[:,0],r[:,0]+sp(r[:,2])],1)
def predice(M,vl,f):
    """vl: los últimos VENTANA valores conocidos. Devuelve por modelo los cuantiles [sesión][Q10,Q50,Q90] del cambio logarítmico"""
    exige(len(vl)==VENTANA,f'hacen falta {VENTANA} VL');l=np.log(np.array(vl,float));r=np.diff(l,prepend=l[0]);n=len(l);S=[]
    for i in range(n-24,n):S.append([r[i],l[i]-l[i-5],l[i]-l[i-15],l[i]-l[i-30],l[i]-l[i-60],max(np.std(r[i-19:i+1]),.0005),np.std(r[i-59:i+1]),l[i]-l[i-59:i+1].max()])
    S=np.array(S);s=S[-1,5]*R[:,None];o={'precio':red_precio(M['precio'],S,f)*s,'red01':red01(M['red01'],S,f)*s,'tipica':np.array(M['tipica'][f])*s};v=np.var(r[1:21])
    for x in r[21:]:v=M['ewma']['lambda']*v+(1-M['ewma']['lambda'])*x*x
    o['ewma']=np.array(M['ewma']['q'][f])*max(v**.5,1e-5)*R[:,None];g=M['garch']['p'][f];w,a,b,mu,h=(g[k] for k in('omega','alfa','beta','mu','v0'))
    for x in r[1:]:h=w+a*(100*x-mu)**2+b*h
    p=a+b;lr=w/(1-p);o['garch']=np.array(M['garch']['q'][f])*(np.sqrt(np.cumsum(lr+(h-lr)*p**np.arange(H)))/100)[:,None]
    return {k:np.sort(o[k],1) for k in MODELOS}
def versiones():return dict(codigo=sha(pathlib.Path(__file__).read_bytes()),modelos=sha((AQUI/'modelos.json').read_bytes()),protocolo=sha((AQUI/'PROTOCOLO_REGISTRO.md').read_bytes()),python=platform.python_version(),numpy=np.__version__)
FIJO=('codigo','modelos','protocolo')
# ---------- cadena
class Registro:
    def __init__(s,ruta,ahora=lambda:dt.datetime.now(UTC)):s.ruta=pathlib.Path(ruta);s.ahora=ahora
    def lee(s):
        if not s.ruta.exists():return []
        t=s.ruta.read_text();exige(t.endswith('\n'),'archivo truncado');E=[];p='0'*64;u=''
        for i,l in enumerate(t.splitlines()):
            try:e=json.loads(l)
            except ValueError:raise Rechazo(f'línea {i} ilegible')
            exige(l==canon(e) and set(e)=={'n','ts','tipo','previa','datos','huella'},f'línea {i} con formato alterado');h=e['huella'];exige(h==sha(canon({k:v for k,v in e.items() if k!='huella'})),f'línea {i}: huella incorrecta');exige(e['n']==i and e['previa']==p,f'línea {i}: cadena rota');exige(e['ts']>=u,f'línea {i}: hora anterior a la previa');p,u=h,e['ts'];E.append(e)
        return E
    @contextlib.contextmanager
    def abre(s):
        """un solo proceso a la vez; o se escribe el grupo completo de sucesos o no se escribe nada"""
        with open(str(s.ruta)+'.lock','w') as c:
            fcntl.flock(c,fcntl.LOCK_EX);E=s.lee();n0=len(E);t=s.ahora();exige(t.tzinfo is not None,'hora sin zona');ts=t.astimezone(UTC).strftime('%Y-%m-%dT%H:%M:%SZ');exige(not E or ts>=E[-1]['ts'],'el reloj va por detrás del último suceso')
            def pon(tipo,datos):
                e=dict(n=len(E),ts=ts,tipo=tipo,previa=E[-1]['huella'] if E else '0'*64,datos=json.loads(canon(datos)));e['huella']=sha(canon(e));E.append(e);return e
            yield E,pon,ts
            if len(E)>n0:
                tmp=str(s.ruta)+'.tmp'
                with open(tmp,'w') as g:g.write(''.join(canon(e)+'\n' for e in E));g.flush();os.fsync(g.fileno())
                os.replace(tmp,s.ruta);d=os.open(s.ruta.parent,os.O_RDONLY);os.fsync(d);os.close(d)
    # ---------- sucesos
    @staticmethod
    def vls(E):
        """por fondo: fecha -> [(valor, suceso)], en el orden en que se recibieron"""
        o={f:{} for f in FONDOS}
        for e in E:
            if e['tipo'] in('inicio','vl'):
                for f,s in e['datos']['vl'].items():
                    for d,v in s:o[f].setdefault(d,[]).append((v,e['n']))
        return o
    @staticmethod
    def valida(vl,ts,V):
        for f,s in vl.items():
            exige(f in FONDOS,f'fondo desconocido: {f}');exige(len({d for d,_ in s})==len(s),'fecha repetida en la entrada')
            for d,v in sorted(s):
                exige(F(d).isoformat()==d and d<=ts[:10],f'{f} {d}: fecha futura o mal escrita');exige(isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v) and v>0,f'{f} {d}: VL no válido');a=[x for x in V[f] if x<d]
                if a:exige(abs(math.log(v/V[f][max(a)][-1][0]))<.25,f'{f} {d}: cambio superior al 25 %, revisar')
                if d not in V[f]:V[f][d]=[(v,-1)]
    def iniciar(s,hist,fuente):
        with s.abre() as(E,pon,ts):
            exige(not E,'el registro ya existe');V={f:{} for f in FONDOS};exige(set(hist)==set(FONDOS),'faltan fondos')
            for f in FONDOS:h=sorted(hist[f]);exige(len(h)>=VENTANA,f'{f}: historia corta');s.valida({f:h},ts,V)
            return pon('inicio',dict(versiones=versiones(),fuente=fuente,vl={f:sorted(hist[f]) for f in FONDOS},huella_historia=sha(canon({f:sorted(hist[f]) for f in FONDOS}))))
    def vl(s,nuevos,fuente):
        """añade VL; si una fecha ya existe con otro valor, guarda la revisión y conserva el valor anterior"""
        with s.abre() as(E,pon,ts):
            exige(E,'registro sin iniciar');V=s.vls(E);s.valida(nuevos,ts,V);W=s.vls(E);n={f:[[d,v] for d,v in sorted(x) if d not in W[f] or W[f][d][-1][0]!=v] for f,x in nuevos.items()};n={f:x for f,x in n.items() if x}
            return pon('vl',dict(fuente=fuente,vl=n,revisa=[[f,d,W[f][d][-1][0]] for f,x in n.items() for d,_ in x if d in W[f]])) if n else None
    @staticmethod
    def entrada(V,f):
        d=sorted(V[f])[-VENTANA:];return d,[V[f][x][-1][0] for x in d]
    @classmethod
    def calcula(c,V,f,M,ts):
        d,v=c.entrada(V,f);q=predice(M,v,FONDOS.index(f));o=objetivos(d[-1]);t=dt.datetime.strptime(ts,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=UTC)
        return dict(fondo=f,D=d[-1],base=v[-1],entrada=sha(canon([d,v])),sesiones=[dict(h=h+1,fecha=x,clase='prediccion' if t<limite(x) else 'estimacion') for h,x in enumerate(o)],q={k:[[round(float(z),10) for z in y] for y in a] for k,a in q.items()})
    @staticmethod
    def vigente(E):return next(e['datos']['versiones'] for e in reversed(E) if e['tipo'] in('inicio','version'))
    def emitir(s):
        """como mucho una emisión por fondo y último VL. Repetir la orden no cambia nada"""
        with s.abre() as(E,pon,ts):
            exige(E,'registro sin iniciar');v=versiones();g=s.vigente(E);exige(all(v[k]==g[k] for k in FIJO),'el código, los modelos o el protocolo han cambiado: anota antes una versión');V=s.vls(E);M=modelos();o={}
            for f in FONDOS:
                a=[e['datos']['D'] for e in E if e['tipo']=='emision' and e['datos']['fondo']==f];D=max(V[f])
                if a and D<=max(a):o[f]='ya emitida';continue
                x=s.calcula(V,f,M,ts)
                if sum(z['clase']=='prediccion' for z in x['sesiones'])<3:o[f]='VL atrasado: no se emite';continue
                x['versiones']={k:v[k] for k in FIJO};pon('emision',x);o[f]='emitida'
            return o
    def cerrado(s,f,d):
        with s.abre() as(E,pon,ts):
            exige(f in FONDOS and F(d).isoformat()==d and d<ts[:10],'fondo o fecha no válidos');exige(d not in s.vls(E)[f],'ese día sí hay VL')
            return None if any(e['tipo']=='cerrado' and e['datos']==dict(fondo=f,fecha=d) for e in E) else pon('cerrado',dict(fondo=f,fecha=d))
    def version(s,motivo):
        with s.abre() as(E,pon,ts):
            v=versiones();exige(E and motivo,'falta el motivo');return pon('version',dict(motivo=motivo,versiones=v)) if any(v[k]!=s.vigente(E)[k] for k in FIJO) else None
    @staticmethod
    def nota(e,h,v):
        """medidas de una sesión, en % de cambio logarítmico"""
        y=math.log(v/e['base']);o={}
        for k in MODELOS:q=e['q'][k][h-1];o[k]=dict(error=round(100*abs(y-q[1]),8),pinball=round(100*sum(max(a*(y-b),(a-1)*(y-b)) for a,b in zip(Q.tolist(),q))/3,8),dentro=int(q[0]<=y<=q[2]),bajo=int(y<q[0]),sobre=int(y>q[2]))
        return round(100*y,8),o
    def resolver(s):
        """anota cada resultado con el PRIMER VL recibido; las revisiones se añaden aparte y no lo sustituyen"""
        with s.abre() as(E,pon,ts):
            V=s.vls(E);hecho={};n=[0,0]
            for e in E:
                if e['tipo'] in('resultado','revision'):hecho.setdefault((e['datos']['emision'],e['datos']['h']),set()).add(e['datos']['version_vl'])
            for e in [x for x in E if x['tipo']=='emision']:
                d=e['datos']
                for z in d['sesiones']:
                    for i,(v,k) in enumerate(V[d['fondo']].get(z['fecha'],[])):
                        if i in hecho.get((e['huella'],z['h']),()):continue
                        y,m=s.nota(d,z['h'],v);pon('revision' if i else 'resultado',dict(emision=e['huella'],fondo=d['fondo'],D=d['D'],h=z['h'],fecha=z['fecha'],clase=z['clase'],vl=v,suceso_vl=k,version_vl=i,cambio=y,medidas=m));n[i>0]+=1
            return dict(resultados=n[0],revisiones=n[1])
    def verificar(s,ancla=None):
        """recorre la cadena, rehace cada emisión solo con los VL recibidos hasta entonces y rehace cada resultado"""
        E=s.lee();exige(E and E[0]['tipo']=='inicio','sin inicio');exige(E[0]['datos']['huella_historia']==sha(canon(E[0]['datos']['vl'])),'la historia inicial no coincide');exige(not ancla or any(e['huella']==ancla for e in E),'la huella guardada fuera NO está en la cadena: registro rehecho');v=versiones();M=modelos();vista=set();n=dict(emisiones=0,rehechas=0,resultados=0);P={e['huella']:e for e in E};res=set()
        for i,e in enumerate(E):
            d=e['datos']
            if e['tipo'] in('inicio','vl'):exige(all(x<=e['ts'][:10] for a in d['vl'].values() for x,_ in a),f'suceso {i}: VL con fecha futura')
            elif e['tipo']=='emision':
                k=(d['fondo'],d['D']);exige(k not in vista,f'suceso {i}: emisión repetida');vista.add(k);n['emisiones']+=1;V=s.vls(E[:i]);g=s.vigente(E[:i]);exige(all(d['versiones'][x]==g[x] for x in FIJO),f'suceso {i}: versión no anotada');dd,vv=s.entrada(V,d['fondo']);exige(d['D']==dd[-1] and d['base']==vv[-1] and d['entrada']==sha(canon([dd,vv])),f'suceso {i}: la entrada no coincide con los VL conocidos')
                if all(v[x]==g[x] for x in FIJO):
                    r=s.calcula(V,d['fondo'],M,e['ts']);exige(r['sesiones']==d['sesiones'],f'suceso {i}: fechas objetivo alteradas');exige(max(abs(a-b) for k in MODELOS for x,y in zip(r['q'][k],d['q'][k]) for a,b in zip(x,y))<1e-8,f'suceso {i}: predicción alterada');n['rehechas']+=1
            elif e['tipo'] in('resultado','revision'):
                p=P.get(d['emision']);exige(p and p['n']<i,f'suceso {i}: resultado sin emisión previa');z=p['datos']['sesiones'][d['h']-1];k=(d['emision'],d['h'],d['version_vl']);exige(k not in res,f'suceso {i}: resultado repetido');res.add(k);x=s.vls(E[:i])[d['fondo']].get(d['fecha'],[]);exige(len(x)>d['version_vl'] and x[d['version_vl']]==(d['vl'],d['suceso_vl']) and z['fecha']==d['fecha'] and z['clase']==d['clase'] and x[0][1]>p['n'],f'suceso {i}: resultado no corresponde');y,m=s.nota(p['datos'],d['h'],d['vl']);exige(abs(y-d['cambio'])<1e-7 and all(abs(m[k][q]-d['medidas'][k][q])<1e-7 for k in MODELOS for q in m[k]),f'suceso {i}: medida alterada');n['resultados']+=1
        n.update(sucesos=len(E),ultima_huella=E[-1]['huella']);return n
    def informe(s):
        """solo sesiones de clase «prediccion» y primer VL; las estimaciones y las revisiones se cuentan aparte"""
        E=s.lee();R=[e['datos'] for e in E if e['tipo']=='resultado'];cer={(e['datos']['fondo'],e['datos']['fecha']) for e in E if e['tipo']=='cerrado'};hechas={(r['emision'],r['h']) for r in R};pend=[(e['datos']['fondo'],z['fecha']) for e in E if e['tipo']=='emision' for z in e['datos']['sesiones'] if (e['huella'],z['h']) not in hechas];o=dict(emisiones=sum(e['tipo']=='emision' for e in E),fechas=len({e['datos']['D'] for e in E if e['tipo']=='emision'}),pendientes=sum(x not in cer for x in pend),sin_VL=sum(x in cer for x in pend),revisiones=sum(e['tipo']=='revision' for e in E),estimaciones=sum(r['clase']!='prediccion' for r in R),casillas=[])
        for f in FONDOS:
            for h in range(1,H+1):
                x=[r['medidas'] for r in R if r['fondo']==f and r['h']==h and r['clase']=='prediccion']
                for k in MODELOS:
                    if x:o['casillas'].append(dict(fondo=f,h=h,modelo=k,n=len(x),**{m:round(float(np.mean([a[k][m] for a in x])),5) for m in('error','pinball','dentro','bajo','sobre')}))
        return o
if __name__=='__main__':
    if len(sys.argv)<3:sys.exit(__doc__)
    r=Registro(sys.argv[1]);c,a=sys.argv[2],sys.argv[3:]
    try:
        if c in('iniciar','vl'):b=pathlib.Path(a[0]).read_bytes();x=getattr(r,c)({f:[tuple(z) for z in s] for f,s in json.loads(b).items()},dict(archivo=pathlib.Path(a[0]).name,sha256=sha(b)));x=x and x['huella']
        elif c in('emitir','resolver','informe','verificar','cerrado','version'):x=getattr(r,c)(*a);x=x['huella'] if isinstance(x,dict) and 'huella' in x else x
        else:sys.exit(__doc__)
        print(json.dumps(x,ensure_ascii=False,indent=1))
    except Rechazo as e:sys.exit(f'RECHAZADO: {e}')
