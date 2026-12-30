"""Registro prospectivo sellado de NEURAL-CONTEXT. BORRADOR: no está activado y la app no lo carga. Reglas en PROTOCOLO_REGISTRO.md.
Una cadena de sucesos que solo crece. La hora del ordenador ordena los sucesos, pero nunca prueba nada: solo puntúa lo cubierto por un sello de tiempo externo (RFC 3161).
  python registro.py REG iniciar historia.json | vl precios.json | manual FONDO ISIN DIVISA FECHA VL FUENTE | emitir | solicitud sello.tsq | recibo sello.tsr
                         cierres | reabrir FONDO FECHA MOTIVO | version MOTIVO | verificar [HUELLA] | informe | decidir"""
import sys,os,json,hashlib,fcntl,math,re,base64,subprocess,tempfile,contextlib,pathlib,platform,shutil,datetime as dt
from zoneinfo import ZoneInfo
import numpy as np,modelo,evaluacion
from modelo import FONDOS,H,VENTANA,UTC,F,Rechazo,exige,habil,limite
AQUI=pathlib.Path(__file__).parent;PIEZAS=('modelo.py','registro.py','evaluacion.py','modelos.json','fondos.json','PROTOCOLO_REGISTRO.md','tsa.pem');MINIMO=2;TOL=1e-8
def canon(x):return json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':'),allow_nan=False)
def sha(b):return hashlib.sha256(b if isinstance(b,bytes) else b.encode()).hexdigest()
def hora(s):return dt.datetime.strptime(s,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=UTC)
def cierre(d):
    """antes del cierre de Nueva York no puede existir el VL de ese día"""
    return dt.datetime.combine(F(d),dt.time(16),ZoneInfo('America/New_York')).astimezone(UTC)
def entorno():return dict(python=platform.python_version(),numpy=np.__version__)
# ---------- sello externo RFC 3161
_vistos={}
def lee_sello(tsr,pem):
    """comprueba la firma contra las autoridades archivadas y devuelve huella, hora, serie y autoridad. Sin autoridad no hay sello"""
    k=(sha(tsr),sha(pem))
    if k in _vistos:return _vistos[k]
    exige(b'BEGIN CERTIFICATE' in pem,'no hay autoridad de sellado configurada: solo simulación')
    with tempfile.TemporaryDirectory() as d:
        a,c=pathlib.Path(d)/'s.tsr',pathlib.Path(d)/'ca.pem';a.write_bytes(tsr);c.write_bytes(pem);env={**os.environ,'LC_ALL':'C'};run=lambda *x:subprocess.run(['openssl','ts',*x],capture_output=True,text=True,env=env)
        t=run('-reply','-in',str(a),'-text');exige(t.returncode==0,'sello ilegible');t=t.stdout;g=lambda p:(re.search(p,t) or [None,None])[1]
        exige(re.search(r'Status: Granted',t),'sello no concedido');exige(g(r'Hash Algorithm: (\S+)')=='sha256','el sello no usa SHA-256')
        m=''.join(re.findall(r'^\s+[0-9a-f]{4} - ((?:[0-9a-f]{2}[ -]){1,16})',t,re.M)).replace(' ','').replace('-','');exige(len(m)==64,'huella del sello ilegible')
        w=dt.datetime.strptime(re.sub(r'\.\d+','',g(r'Time stamp: (.+?) GMT')),'%b %d %H:%M:%S %Y').replace(tzinfo=UTC)
        v=run('-verify','-digest',m,'-in',str(a),'-CAfile',str(c),'-attime',str(int(w.timestamp())));exige(v.returncode==0 and 'Verification: OK' in v.stdout+v.stderr,'la firma del sello no es válida para la autoridad archivada')
        p=g(r'Accuracy: (.+)') or '';n=lambda u:int((re.search(r'0x([0-9A-F]+) '+u,p) or [0,'0'])[1],16);margen=n('seconds')+(1 if re.search(r'(millis|micros)',p) else 0)
        r=dict(huella=m,hora=(w+dt.timedelta(seconds=margen+1)).strftime('%Y-%m-%dT%H:%M:%SZ'),serie=g(r'Serial number: (\S+)'),politica=g(r'Policy OID: (\S+)'),autoridad=(g(r'TSA: (.+)') or 'sin nombre').strip())   # hora más tardía posible
    _vistos[k]=r;return r
# ---------- estado: se obtiene leyendo la cadena en orden
class Estado:
    def __init__(s):s.obs={f:{} for f in FONDOS};s.cerr={f:{} for f in FONDOS};s.emis=[];s.sellos=[];s.cohortes=[];s.dec=[];s.doc=set();s.fin={};s.h=[];s.reab=[]
    def aplica(s,e):
        d,n,t=e['datos'],e['n'],e['tipo'];s.h.append(e['huella'])
        if t in('inicio','version'):s.cohortes.append(dict(n=n,id=d['cohorte'],piezas=d['piezas'],entorno=d['entorno'],motivo=d.get('motivo','inicio')))
        if t=='inicio':
            for f,x in d['historia'].items():
                for a,v in x:s.obs[f][a]=[dict(vl=v,n=n,ok=False)]
                s.fin[f]=max(s.obs[f])
        if t=='vl':
            for o in d['obs']:s.obs[o['fondo']].setdefault(o['fecha'],[]).append(dict(vl=float(o['vl']),n=n,ok=d['documento'] is not None))
        if t=='emision':s.emis.append(dict(n=n,cohorte=s.cohortes[-1]['id'],**d))
        if t=='recibo':s.sellos.append(d)
        if t=='cerrado':s.cerr[d['fondo']][d['fecha']]=n
        if t=='reabierto':s.cerr[d['fondo']].pop(d['fecha']);s.reab.append(d)
        if t=='decision':s.dec.append(d)
    def valor(s,f,a):
        """VL vigente para calcular: el último con documento; si no hay, el último recibido"""
        x=s.obs[f][a];return ([o for o in x if o['ok']] or x)[-1]['vl']
    def primero(s,f,a):
        """VL que puntúa: el primero con documento oficial"""
        return next((o for o in s.obs[f].get(a,[]) if o['ok']),None)
    def ventana(s,f):d=sorted(s.obs[f])[-VENTANA:];return dict(fondo=f,fechas=d,vl=[s.valor(f,a) for a in d])
    def faltan(s,f,D):
        """días hábiles sin VL y sin cierre comprobado desde el fin de la historia inicial"""
        r=[];x=F(s.fin[f])+dt.timedelta(1)
        while x.isoformat()<D:
            a=x.isoformat()
            if habil(x) and a not in s.obs[f] and a not in s.cerr[f]:r.append(a)
            x+=dt.timedelta(1)
        return r
def lee(b):
    exige(b.endswith(b'\n'),'archivo truncado');E=[];p='0'*64;u=''
    for i,l in enumerate(b.decode().splitlines()):
        try:e=json.loads(l)
        except ValueError:raise Rechazo(f'línea {i} ilegible')
        exige(l==canon(e) and set(e)=={'n','ts','tipo','previa','datos','huella'},f'línea {i} con formato alterado');h=e['huella'];exige(h==sha(canon({k:v for k,v in e.items() if k!='huella'})),f'línea {i}: huella incorrecta');exige(e['n']==i and e['previa']==p,f'línea {i}: cadena rota');exige(e['ts']>=u,f'línea {i}: hora anterior a la previa');p,u=h,e['ts'];E.append(e)
    return E
class Registro:
    def __init__(s,ruta,ahora=lambda:dt.datetime.now(UTC),piezas=AQUI):s.dir=pathlib.Path(ruta);s.ruta=s.dir/'cadena.jsonl';s.art=s.dir/'archivo';s.ahora=ahora;s.piezas=pathlib.Path(piezas)
    def lee(s):return lee(s.ruta.read_bytes()) if s.ruta.exists() else []
    def estado(s,E=None):
        S=Estado()
        for e in s.lee() if E is None else E:S.aplica(e)
        return S
    def archiva(s,b,sub='documentos'):
        """guarda el contenido por su huella; nunca se sobrescribe"""
        h=sha(b);p=s.art/sub/h;p.parent.mkdir(parents=True,exist_ok=True)
        if not p.exists():t=p.with_suffix('.tmp');t.write_bytes(b);os.replace(t,p)
        exige(sha(p.read_bytes())==h,f'archivo {h[:12]} dañado');return h
    def saca(s,h,sub='documentos'):
        p=s.art/sub/h;exige(p.exists(),f'falta el archivo {h[:12]}');b=p.read_bytes();exige(sha(b)==h,f'archivo {h[:12]} alterado');return b
    def actual(s):return {k:sha((s.piezas/k).read_bytes()) for k in PIEZAS}
    def congela(s):
        """archiva todas las piezas de la versión en uso"""
        p={k:s.archiva((s.piezas/k).read_bytes(),'piezas') for k in PIEZAS};return dict(piezas=p,cohorte=sha(canon(p)),entorno=entorno())
    @contextlib.contextmanager
    def abre(s):
        """un solo proceso a la vez; el grupo de sucesos se escribe entero o no se escribe"""
        s.dir.mkdir(parents=True,exist_ok=True)
        with open(s.dir/'cerrojo','w') as c:
            fcntl.flock(c,fcntl.LOCK_EX);E=s.lee();n0=len(E);S=s.estado(E);t=s.ahora();exige(t.tzinfo is not None,'hora sin zona');ts=t.astimezone(UTC).strftime('%Y-%m-%dT%H:%M:%SZ');exige(not E or ts>=E[-1]['ts'],'el reloj va por detrás del último suceso')
            def pon(tipo,datos):
                e=dict(n=len(E),ts=ts,tipo=tipo,previa=E[-1]['huella'] if E else '0'*64,datos=json.loads(canon(datos)));e['huella']=sha(canon(e));E.append(e);S.aplica(e);return e
            yield S,pon,ts
            if len(E)>n0:
                tmp=s.dir/'cadena.tmp'
                with open(tmp,'w') as g:g.write(''.join(canon(e)+'\n' for e in E));g.flush();os.fsync(g.fileno())
                os.replace(tmp,s.ruta);d=os.open(s.dir,os.O_RDONLY);os.fsync(d);os.close(d)
    def iniciada(s,S):exige(S.cohortes,'registro sin iniciar');exige(s.actual()==S.cohortes[-1]['piezas'],'el código, los modelos o las reglas han cambiado: anota antes una versión')
    # ---------- sucesos
    def iniciar(s,hist,origen):
        """hist: {fondo: [[fecha, VL]]} en la escala del VL oficial. La historia no puntúa: solo alimenta los modelos"""
        with s.abre() as(S,pon,ts):
            exige(not S.cohortes,'el registro ya existe');exige(set(hist)==set(FONDOS),'faltan fondos')
            for f in FONDOS:
                h=hist[f];exige(len(h)>=VENTANA and [a for a,_ in h]==sorted({a for a,_ in h}),f'{f}: historia corta, repetida o desordenada');exige(all(F(a).isoformat()==a and hora(ts)>=cierre(a) and isinstance(v,(int,float)) and math.isfinite(v) and v>0 for a,v in h),f'{f}: historia no válida')
            return pon('inicio',dict(**s.congela(),origen=origen,historia={f:[[a,float(v)] for a,v in hist[f]] for f in FONDOS}))
    def _vl(s,S,pon,ts,obs,doc,generado=None):
        G=json.loads((s.piezas/'fondos.json').read_text());n=[];t=hora(ts)
        for o in obs:
            exige(set(o)=={'fondo','isin','divisa','fecha','vl'},'observación incompleta');f,a=o['fondo'],o['fecha'];exige(f in G,f'fondo desconocido: {f}');exige(o['isin']==G[f]['isin'],f'{f}: el ISIN {o["isin"]} no es el del fondo');exige(o['divisa']==G[f]['divisa'],f'{f}: divisa {o["divisa"]}');d=F(a);exige(d.isoformat()==a and d.weekday()<5,f'{f} {a}: fecha no válida');exige(isinstance(o['vl'],str) and re.fullmatch(r'\d+(\.\d+)?',o['vl']),f'{f} {a}: VL no válido');v=float(o['vl']);exige(v>0,f'{f} {a}: VL no válido')
            exige(t>=cierre(a) and (generado is None or generado>=cierre(a)),f'{f} {a}: el mercado no había cerrado');x=S.obs[f].get(a,[])
            if x and x[-1]['vl']==v and (x[-1]['ok'] or not doc):continue
            exige(a not in S.cerr[f],f'{f} {a}: consta como día sin VL; usa «reabrir» y explica el motivo');exige(a>min(S.obs[f]),f'{f} {a}: anterior a la historia');p=max(k for k in S.obs[f] if k<a);exige(abs(math.log(v/S.valor(f,p)))<.25,f'{f} {a}: cambio superior al 25 %, revisar');n.append(o)
        exige(len({(o['fondo'],o['fecha']) for o in n})==len(n),'observación repetida');n.sort(key=lambda o:(o['fecha'],o['fondo']))
        return pon('vl',dict(documento=doc,obs=n,revisa=[[o['fondo'],o['fecha'],S.valor(o['fondo'],o['fecha'])] for o in n if o['fecha'] in S.obs[o['fondo']] and S.valor(o['fondo'],o['fecha'])!=float(o['vl'])])) if n else None
    @staticmethod
    def documento(b,G):
        """lee el archivo público de cierres (esquema 110). Los valores salen del documento, no se teclean"""
        try:j=json.loads(b,parse_float=str,parse_int=str)
        except ValueError:raise Rechazo('documento ilegible')
        exige(isinstance(j,dict) and j.get('schema')=='110' and isinstance(j.get('generated'),str) and isinstance(j.get('series'),dict),'documento de tipo desconocido');g=dt.datetime.fromisoformat(j['generated']);exige(g.tzinfo is not None,'documento sin zona horaria');o=[];n=[]
        for f,x in G.items():
            y=j['series'].get(x['isin'])
            if not y or y.get('ok') is not True:n.append(f);continue
            exige(y.get('source')==x['fuente'],f'{f}: la fuente no es la ficha oficial del fondo');o+=[dict(fondo=f,isin=x['isin'],divisa=y.get('currency'),fecha=a,vl=v) for a,v in sorted(y['values'].items())]
        return g.astimezone(UTC),o,n
    def vl(s,b):
        """b: contenido del documento oficial. Es la única vía que puntúa"""
        with s.abre() as(S,pon,ts):
            s.iniciada(S);G=json.loads((s.piezas/'fondos.json').read_text());g,o,n=s.documento(b,G);exige(g<=hora(ts)+dt.timedelta(minutes=5),'el documento tiene fecha futura');o=[x for x in o if x['fecha']>=min(S.obs[x['fondo']])]
            return s._vl(S,pon,ts,o,dict(sha256=s.archiva(b),generado=g.strftime('%Y-%m-%dT%H:%M:%SZ'),sin_datos=n),g)
    def manual(s,fondo,isin,divisa,fecha,vl,fuente):
        """apunte a mano: sirve para calcular, pero no puntúa hasta que un documento oficial traiga el mismo valor"""
        with s.abre() as(S,pon,ts):s.iniciada(S);exige(fuente,'falta la fuente');return s._vl(S,pon,ts,[dict(fondo=fondo,isin=isin,divisa=divisa,fecha=fecha,vl=vl)],None)
    def emitir(s):
        """como mucho una emisión por fondo y último VL. Repetir la orden no cambia nada"""
        with s.abre() as(S,pon,ts):
            s.iniciada(S);M=json.loads((s.piezas/'modelos.json').read_text());G=json.loads((s.piezas/'fondos.json').read_text());o={}
            for f in FONDOS:
                w=S.ventana(f);D=w['fechas'][-1];a=[e['D'] for e in S.emis if e['fondo']==f]
                if a and D<=max(a):o[f]='ya emitida';continue
                x=modelo.fila(M,G,w);modelo.valida(x['q'])
                if sum(hora(ts)<limite(z['fecha']) for z in x['sesiones'])<MINIMO:o[f]='VL atrasado: no se emite';continue
                pon('emision',dict(fondo=f,D=D,base=w['vl'][-1],entrada=sha(canon(w)),faltan=S.faltan(f,D),saltados=[k for k in sorted(S.obs[f]) if a and max(a)<k<D],sesiones=[dict(**z,limite=limite(z['fecha']).strftime('%Y-%m-%dT%H:%M:%SZ')) for z in x['sesiones']],q=x['q'],p=x['p']));o[f]='emitida'
            return o
    def solicitud(s,ruta):
        """prepara la petición de sello de la última huella, que cubre todo lo anterior"""
        E=s.lee();exige(E,'registro sin iniciar');h=E[-1]['huella'];r=subprocess.run(['openssl','ts','-query','-digest',h,'-sha256','-cert','-out',str(ruta)],capture_output=True,text=True);exige(r.returncode==0,'no se pudo crear la petición');return h
    def pem(s,c):return s.saca(c['piezas']['tsa.pem'],'piezas')
    def recibo(s,tsr):
        with s.abre() as(S,pon,ts):
            exige(S.cohortes,'registro sin iniciar');r=lee_sello(tsr,s.pem(S.cohortes[-1]));exige(r['huella'] in S.h,'el sello no corresponde a ningún suceso de este registro');exige(hora(r['hora'])<=hora(ts)+dt.timedelta(minutes=2),'el sello es posterior a la hora local: revisa el reloj')
            if any(x['serie']==r['serie'] and x['huella']==r['huella'] for x in S.sellos):return None
            return pon('recibo',dict(**r,n=S.h.index(r['huella']),tsr=base64.b64encode(tsr).decode()))
    def cierres(s):
        """anota como «sin VL» los días hábiles que un documento oficial omite cuando ya trae 3 sesiones posteriores"""
        with s.abre() as(S,pon,ts):
            s.iniciada(S);o=[];E=[e for e in s.lee() if e['tipo']=='vl' and e['datos']['documento']];exige(E,'sin documentos oficiales');G=json.loads((s.piezas/'fondos.json').read_text());h=E[-1]['datos']['documento']['sha256'];V={f:sorted(x['fecha'] for x in s.documento(s.saca(h),G)[1] if x['fondo']==f) for f in FONDOS}
            for f in FONDOS:
                for a in S.faltan(f,max(S.obs[f])):
                    if V[f] and V[f][0]<a and a not in V[f] and sum(x>a for x in V[f])>=3:pon('cerrado',dict(fondo=f,fecha=a,documento=h));o.append([f,a])
            return o
    def reabrir(s,f,a,motivo):
        """anula un cierre anotado. No cambia fechas objetivo ni decisiones ya tomadas"""
        with s.abre() as(S,pon,ts):s.iniciada(S);exige(f in FONDOS and a in S.cerr[f],'ese día no consta como cerrado');exige(motivo,'falta el motivo');return pon('reabierto',dict(fondo=f,fecha=a,motivo=motivo))
    def version(s,motivo):
        """archiva las piezas nuevas y abre otra cohorte; la cuenta de fechas empieza de cero"""
        with s.abre() as(S,pon,ts):exige(S.cohortes,'registro sin iniciar');exige(motivo,'falta el motivo');return pon('version',dict(motivo=motivo,**s.congela())) if s.actual()!=S.cohortes[-1]['piezas'] else None
    # ---------- comprobación
    def rehace(s,c,W):
        """ejecuta la copia archivada de esa versión, en un proceso aparte"""
        with tempfile.TemporaryDirectory() as d:
            for k in('modelo.py','modelos.json','fondos.json'):(pathlib.Path(d)/k).write_bytes(s.saca(c['piezas'][k],'piezas'))
            r=subprocess.run([sys.executable,'-I',d+'/modelo.py'],input=json.dumps(W),capture_output=True,text=True);exige(r.returncode==0,'la versión archivada no se puede ejecutar: '+r.stderr[-200:]);return json.loads(r.stdout)
    def verificar(s,ancla=None):
        """recorre la cadena y rehace todas las emisiones con el código archivado de su versión y los VL conocidos entonces. Lo que no se puede rehacer es un fallo"""
        E=s.lee();exige(E and E[0]['tipo']=='inicio' and sum(e['tipo']=='inicio' for e in E)==1,'inicio incorrecto');exige(not ancla or any(e['huella']==ancla for e in E),'la huella guardada fuera NO está en la cadena: registro rehecho');S=Estado();lote={};n=dict(sucesos=len(E),emisiones=0,rehechas=0,sellos=0,decisiones=0)
        for e in E:
            i,d,t=e['n'],e['datos'],e['tipo']
            if t in('inicio','version'):
                exige(set(d['piezas'])==set(PIEZAS) and d['cohorte']==sha(canon(d['piezas'])),f'suceso {i}: versión incompleta');[s.saca(h,'piezas') for h in d['piezas'].values()]
            elif t=='vl':
                exige(d['obs'],f'suceso {i}: vacío');G=json.loads(s.saca(S.cohortes[-1]['piezas']['fondos.json'],'piezas'))
                for o in d['obs']:exige(o['isin']==G[o['fondo']]['isin'] and o['divisa']==G[o['fondo']]['divisa'] and hora(e['ts'])>=cierre(o['fecha']),f'suceso {i}: observación no válida')
                if d['documento']:
                    g,x,_=s.documento(s.saca(d['documento']['sha256']),G);exige(g<=hora(e['ts'])+dt.timedelta(minutes=5) and all(o in x and g>=cierre(o['fecha']) for o in d['obs']),f'suceso {i}: el documento no dice eso')
            elif t=='emision':
                f=d['fondo'];w=S.ventana(f);modelo.valida(d['q']);exige(all(x['D']<d['D'] for x in S.emis if x['fondo']==f),f'suceso {i}: emisión repetida');exige(d['D']==w['fechas'][-1] and d['base']==w['vl'][-1] and d['entrada']==sha(canon(w)) and d['faltan']==S.faltan(f,d['D']),f'suceso {i}: la entrada no coincide con los VL conocidos');lote.setdefault(len(S.cohortes)-1,[]).append((i,w,d));n['emisiones']+=1
            elif t=='recibo':
                r=lee_sello(base64.b64decode(d['tsr'],validate=True),s.pem(S.cohortes[-1]));exige(r=={k:d[k] for k in r} and d['n']<i and S.h[d['n']]==r['huella'],f'suceso {i}: sello alterado');n['sellos']+=1
            elif t=='cerrado':
                f,a=d['fondo'],d['fecha'];G=json.loads(s.saca(S.cohortes[-1]['piezas']['fondos.json'],'piezas'));V=[x['fecha'] for x in s.documento(s.saca(d['documento']),G)[1] if x['fondo']==f];exige(a not in S.obs[f] and a not in V and sum(x>a for x in V)>=3,f'suceso {i}: cierre sin prueba')
            elif t=='reabierto':exige(d['fecha'] in S.cerr[d['fondo']],f'suceso {i}: reapertura sin cierre')
            elif t=='decision':
                if S.cohortes[-1]['piezas']['evaluacion.py']==sha((AQUI/'evaluacion.py').read_bytes()):exige(evaluacion.decide(S,S.cohortes[-1]['id'])==d,f'suceso {i}: decisión alterada');n['decisiones']+=1
                else:n['decisiones_no_rehechas']=n.get('decisiones_no_rehechas',0)+1
            else:exige(False,f'suceso {i}: tipo desconocido')
            S.aplica(e)
        for k,L in lote.items():
            R=s.rehace(S.cohortes[k],[w for _,w,_ in L]);exige(len(R)==len(L),'faltan emisiones por rehacer')
            for (i,_,d),r in zip(L,R):
                modelo.valida(r['q']);exige([(z['h'],z['fecha'],z['limite']) for z in d['sesiones']]==[(z['h'],z['fecha'],limite(z['fecha']).strftime('%Y-%m-%dT%H:%M:%SZ')) for z in r['sesiones']],f'suceso {i}: fechas objetivo alteradas');exige(set(d['p'])==set(r['p']) and all(len(d['p'][m])==H for m in r['p']),f'suceso {i}: probabilidades alteradas')
                exige(max([abs(a-b) for m in r['q'] for x,y in zip(r['q'][m],d['q'][m],strict=True) for a,b in zip(x,y,strict=True)]+[abs(a-b) for m in r['p'] for a,b in zip(r['p'][m],d['p'][m],strict=True)])<TOL,f'suceso {i}: predicción alterada');n['rehechas']+=1
        exige(n['rehechas']==n['emisiones'],'hay emisiones sin rehacer');n['ultima_huella']=E[-1]['huella'];s._S=S;return n
    def informe(s):
        """verifica primero; después, una cuenta separada por versión"""
        v=s.verificar();return dict(verificacion=v,cohortes=[evaluacion.resume(s._S,c) for c in s._S.cohortes])
    def decidir(s):
        """anota la decisión de la versión vigente al llegar a 250 y, si continúa, a 500 fechas. Una vez anotada no cambia"""
        s.verificar()
        with s.abre() as(S,pon,ts):s.iniciada(S);d=evaluacion.decide(S,S.cohortes[-1]['id']);return pon('decision',d) if d else None
if __name__=='__main__':
    if len(sys.argv)<3:sys.exit(__doc__)
    r=Registro(sys.argv[1]);c,a=sys.argv[2],sys.argv[3:];leer=lambda:pathlib.Path(a[0]).read_bytes()
    try:
        if c=='iniciar':b=leer();x=r.iniciar(json.loads(b),dict(archivo=pathlib.Path(a[0]).name,sha256=sha(b)))
        elif c in('vl','recibo'):x=getattr(r,c)(leer())
        elif c in('manual','emitir','solicitud','cierres','reabrir','version','verificar','informe','decidir'):x=getattr(r,c)(*a)
        else:sys.exit(__doc__)
        print(json.dumps(x['huella'] if isinstance(x,dict) and 'previa' in x else x,ensure_ascii=False,indent=1))
    except Rechazo as e:sys.exit(f'RECHAZADO: {e}')
