"""Registro prospectivo sellado de NEURAL-CONTEXT. BORRADOR: no está activado y la app no lo carga. Reglas en PROTOCOLO_REGISTRO.md.
Una cadena de sucesos que solo crece. La hora del ordenador ordena los sucesos, pero nunca prueba nada: solo puntúa lo cubierto por un sello de tiempo externo (RFC 3161).
Todo es SIMULACIÓN salvo que el titular apruebe una versión y quien lea el informe aporte, desde fuera del registro, la huella de esa aprobación.
  python registro.py REG [--aprobadas HUELLA,…] ORDEN
  iniciar historia.json | aprobar aprobacion.json | vl CARPETA_DE_RECOGIDA | manual FONDO ISIN DIVISA FECHA VL FUENTE | emitir | solicitud sello.tsq | recibo sello.tsr [crl]
  cierres | reabrir FONDO FECHA MOTIVO | version MOTIVO | plantilla | verificar [HUELLA] | informe | decidir"""
import sys,os,json,hashlib,fcntl,math,re,base64,subprocess,tempfile,contextlib,pathlib,platform,shutil,datetime as dt
from zoneinfo import ZoneInfo
import numpy as np,modelo,evaluacion,recolector
from modelo import FONDOS,H,VENTANA,UTC,F,Rechazo,exige,habil,limite
AQUI=pathlib.Path(__file__).parent;PIEZAS=('modelo.py','registro.py','evaluacion.py','modelos.json','fondos.json','PROTOCOLO_REGISTRO.md','tsa.pem','recolector.py','recolector.pem','politica.json');CONFIANZA=('tsa.pem','recolector.pem','politica.json');MINIMO=2;TOL=1e-8
def canon(x):return json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':'),allow_nan=False)
def sha(b):return hashlib.sha256(b if isinstance(b,bytes) else b.encode()).hexdigest()
def hora(s):return dt.datetime.strptime(s,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=UTC)
def cierre(d):
    """antes del cierre de Nueva York no puede existir el VL de ese día"""
    return dt.datetime.combine(F(d),dt.time(16),ZoneInfo('America/New_York')).astimezone(UTC)
def entorno():return dict(python=platform.python_version(),numpy=np.__version__)
# ---------- sello externo RFC 3161
_vistos={}
def lee_crl(b):
    r=subprocess.run(['openssl','crl','-outform','PEM']+([] if b'BEGIN X509 CRL' in b else ['-inform','DER']),input=b,capture_output=True);exige(r.returncode==0,'lista de revocación ilegible');return r.stdout
def lee_sello(tsr,pem,crl=None):
    """comprueba la firma contra las autoridades archivadas (y, si se da, contra su lista de revocación) y devuelve huella, hora, serie y autoridad. Sin autoridad no hay sello"""
    k=(sha(tsr),sha(pem),sha(crl) if crl else None)
    if k in _vistos:return _vistos[k]
    exige(b'BEGIN CERTIFICATE' in pem,'no hay autoridad de sellado configurada: solo simulación')
    with tempfile.TemporaryDirectory() as d:
        a,c=pathlib.Path(d)/'s.tsr',pathlib.Path(d)/'ca.pem';a.write_bytes(tsr);c.write_bytes(pem+(b'\n'+lee_crl(crl) if crl else b''));env={**os.environ,'LC_ALL':'C','OPENSSL_CONF':os.devnull};run=lambda *x:subprocess.run(['openssl','ts',*x],capture_output=True,text=True,env=env)
        t=run('-reply','-in',str(a),'-text');exige(t.returncode==0,'sello ilegible');t=t.stdout;g=lambda p:(re.search(p,t) or [None,None])[1]
        exige(re.search(r'Status: Granted',t),'sello no concedido');exige(g(r'Hash Algorithm: (\S+)')=='sha256','el sello no usa SHA-256')
        m=''.join(re.findall(r'^\s+[0-9a-f]{4} - ((?:[0-9a-f]{2}[ -]){1,16})',t,re.M)).replace(' ','').replace('-','');exige(len(m)==64,'huella del sello ilegible')
        w=dt.datetime.strptime(re.sub(r'\.\d+','',g(r'Time stamp: (.+?) GMT')),'%b %d %H:%M:%S %Y').replace(tzinfo=UTC)
        v=run('-verify','-digest',m,'-in',str(a),'-CAfile',str(c),*(['-crl_check'] if crl else []),'-attime',str(int(w.timestamp())));exige(v.returncode==0 and 'Verification: OK' in v.stdout+v.stderr,'la firma del sello no es válida para la autoridad archivada'+(' o su certificado está revocado' if crl else ''))
        p=g(r'Accuracy: (.+)') or '';n=lambda u:int((re.search(r'0x([0-9A-F]+) '+u,p) or [0,'0'])[1],16);margen=n('seconds')+(1 if re.search(r'(millis|micros)',p) else 0)
        r=dict(huella=m,hora=(w+dt.timedelta(seconds=margen+1)).strftime('%Y-%m-%dT%H:%M:%SZ'),serie=g(r'Serial number: (\S+)'),politica=g(r'Policy OID: (\S+)'),autoridad=(g(r'TSA: (.+)') or 'sin nombre').strip())   # hora más tardía posible
    _vistos[k]=r;return r
# ---------- estado: se obtiene leyendo la cadena en orden
class Estado:
    def __init__(s):s.obs={f:{} for f in FONDOS};s.cerr={f:{} for f in FONDOS};s.emis=[];s.sellos=[];s.cohortes=[];s.dec=[];s.doc=set();s.fin={};s.h=[];s.reab=[];s.aprob={};s.desde={};s.rec={};s.conf={};s.modo={};s.reales={}
    def aplica(s,e):
        d,n,t=e['datos'],e['n'],e['tipo'];s.h.append(e['huella'])
        if t in('inicio','version'):s.cohortes.append(dict(n=n,id=e['huella'],artefactos=d['artefactos'],modo=d['modo'],piezas=d['piezas'],entorno=d['entorno'],motivo=d.get('motivo','inicio')));s.conf[e['huella']]=[d['piezas'][k] for k in CONFIANZA];s.modo[e['huella']]=d['modo']
        yo=s.cohortes[-1]['id']
        if t=='inicio':
            for f,x in d['historia'].items():
                for a,v in x:s.obs[f][a]=[dict(vl=v,n=n,c=yo,ok=False,ini=True)]
                s.fin[f]=max(s.obs[f])
        if t=='vl':
            for o in d['obs']:s.obs[o['fondo']].setdefault(o['fecha'],[]).append(dict(vl=float(o['vl']),n=n,c=yo,ok=d['recogida'] is not None,ini=False,hora=d['recogida'] and d['recogida']['inicio']))
        if t=='vl' and d['recogida']:s.rec[n]=dict(n=n,c=yo,ok=True,hora=d['recogida']['inicio'],rec=d['recogida'])
        if t=='aprobacion':s.aprob.setdefault(d['cohorte'],(n,d['documento']))
        if t=='emision':s.emis.append(dict(n=n,cohorte=s.cohortes[-1]['id'],**d))
        if t=='recibo':      # la aprobación empieza a valer a la hora del primer sello externo que la cubre; la hora del ordenador no cuenta
            s.sellos.append(d)
            for k in d['cohortes']:
                if k in s.aprob and d['n']>=s.aprob[k][0]:s.desde.setdefault(k,d['hora'])
        if t=='cerrado':s.cerr[d['fondo']].setdefault(d['fecha'],[]).append(s.rec[d['suceso']])
        if t=='reabierto':s.cerr[d['fondo']][d['fecha']]=[o for o in s.cerr[d['fondo']][d['fecha']] if not s.vale(o,yo)];s.reab.append(d)
        if t=='decision':s.dec.append(d)
    # Cada versión (X) ve solo lo que su propia confianza admite. Nada de lo que recoja una versión ajena o sin aprobar le sirve, ni la estorba
    def vale(s,o,X):
        """¿puede usar X lo recogido en la versión o['c']? Misma autoridad, clave del recolector y política; y si X es de producción, con hora de recogida posterior a la hora sellada en que se aprobó la versión que lo recogió. No importa cuándo se anotó"""
        c=o['c'];return o['ok'] and s.conf[c]==s.conf[X] and (s.modo[X]!='PRODUCCION' or c in s.desde and o['hora']>s.desde[c] and (X not in s.reales or c in s.reales))
    def ultima(s,X):
        """última recogida hecha con la misma confianza, aprobada o no"""
        return next((o['rec'] for o in reversed(s.rec.values()) if s.conf[o['c']]==s.conf[X]),None)
    def visibles(s,f,a,X):return [o for o in s.obs[f].get(a,[]) if o['ini'] or s.vale(o,X) or not o['ok'] and o['c']==X]
    def fechas(s,f,X):return sorted(a for a in s.obs[f] if s.visibles(f,a,X))
    def vigente(s,f,a,X):
        """VL para calcular: el último de una recogida válida; si no hay, el último recibido"""
        x=s.visibles(f,a,X);return ([o for o in x if o['ok']] or x)[-1]
    def valor(s,f,a,X):return s.vigente(f,a,X)['vl']
    def sin_origen(s,f,fechas,X):
        """entradas que no vienen de una recogida válida ni de la historia inicial congelada. El VL de partida tiene que venir siempre de una recogida"""
        return [a for a in fechas if not ((o:=s.vigente(f,a,X))['ok'] or o['ini'] and a!=fechas[-1])]
    def origenes(s,f,fechas,X):return sorted({o['c'] for o in(s.vigente(f,a,X) for a in fechas) if o['ok']})
    def primero(s,f,a,X):
        """VL que puntúa: el primero de una recogida válida para esa versión"""
        return next((o for o in s.obs[f].get(a,[]) if s.vale(o,X)),None)
    def cerrado(s,f,a,X):return any(s.vale(o,X) for o in s.cerr[f].get(a,[]))
    def ventana(s,f,X):d=s.fechas(f,X)[-VENTANA:];return dict(fondo=f,fechas=d,vl=[s.valor(f,a,X) for a in d])
    def faltan(s,f,D,X):
        """días hábiles sin VL y sin cierre comprobado desde el fin de la historia inicial"""
        r=[];x=F(s.fin[f])+dt.timedelta(1)
        while x.isoformat()<D:
            a=x.isoformat()
            if habil(x) and not s.visibles(f,a,X) and not s.cerrado(f,a,X):r.append(a)
            x+=dt.timedelta(1)
        return r
def lee(b):
    exige(b.endswith(b'\n'),'archivo truncado');E=[];p='0'*64;u=''
    for i,l in enumerate(b.decode().splitlines()):
        try:e=json.loads(l)
        except ValueError:raise Rechazo(f'línea {i} ilegible')
        exige(l==canon(e) and set(e)=={'n','ts','tipo','previa','datos','huella'},f'línea {i} con formato alterado');h=e['huella'];exige(h==sha(canon({k:v for k,v in e.items() if k!='huella'})),f'línea {i}: huella incorrecta');exige(e['n']==i and e['previa']==p,f'línea {i}: cadena rota');exige(e['ts']>=u,f'línea {i}: hora anterior a la previa');p,u=h,e['ts'];E.append(e)
    return E
def repite(b,aprobadas):
    """decisión que corresponde a una cadena; la usa la verificación con el código archivado"""
    S=Estado();[S.aplica(e) for e in lee(b)];c=S.cohortes[-1]['id'];S.reales={k:n for k,(n,h) in S.aprob.items() if h in aprobadas and k in S.desde};return evaluacion.decide(S,c)
class Registro:
    def __init__(s,ruta,ahora=lambda:dt.datetime.now(UTC),piezas=AQUI,aprobadas=()):s.aprobadas=set(aprobadas);s.dir=pathlib.Path(ruta);s.ruta=s.dir/'cadena.jsonl';s.art=s.dir/'archivo';s.ahora=ahora;s.piezas=pathlib.Path(piezas)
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
        p={k:s.archiva((s.piezas/k).read_bytes(),'piezas') for k in PIEZAS};return dict(piezas=p,artefactos=sha(canon(p)),modo=s.politica(p)['modo'],entorno=entorno())
    def politica(s,p):
        j=json.loads(s.saca(p['politica.json'],'piezas'));exige(set(j)=={'modo','politicas_sello','exige_crl','max_min_recogida'} and j['modo'] in('SIMULACION','PRODUCCION'),'política no válida');return j
    def sello(s,c,tsr,crl=None):
        """comprueba un sello con la autoridad y la política de ESA versión, no con las vigentes"""
        P=s.politica(c['piezas']);exige(crl or not P['exige_crl'],'falta la lista de revocación de la autoridad');r=lee_sello(tsr,s.pem(c),crl);exige(not P['politicas_sello'] or r['politica'] in P['politicas_sello'],'política de sellado no admitida');exige(P['politicas_sello'] or P['modo']!='PRODUCCION','producción sin política de sellado');return r
    def ficha(s,c):return json.loads(s.saca(c['piezas']['fondos.json'],'piezas'))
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
    # ---------- autorización del titular
    def resumen(s,c):
        """lo que el titular aprueba de una versión, en claro. El certificado va por su huella SHA-256"""
        P=s.politica(c['piezas']);q=subprocess.run(['openssl','x509','-noout','-fingerprint','-sha256'],input=s.pem(c),capture_output=True,text=False).stdout.decode();return dict(esquema='aprobacion-1',cohorte=c['id'],artefactos=c['artefactos'],autoridad_sha256=q.split('=')[-1].strip().replace(':','').lower(),certificados=s.pem(c).count(b'BEGIN CERTIFICATE'),politicas_sello=P['politicas_sello'],recolector_sha256=c['piezas']['recolector.pem'])
    def plantilla(s):S=s.estado();s.iniciada(S);return dict(**s.resumen(S.cohortes[-1]),texto='Apruebo que esta versión puntúe en producción.')
    def _aprobacion(s,S,b):
        try:j=json.loads(b)
        except ValueError:raise Rechazo('aprobación ilegible')
        c=S.cohortes[-1];exige(c['modo']=='PRODUCCION','una versión de simulación no se puede aprobar');exige(isinstance(j,dict) and isinstance(j.pop('texto',None),str) and j==s.resumen(c),'la aprobación no corresponde a esta versión');exige(j['certificados']==1 and j['politicas_sello'] and s.saca(c['piezas']['recolector.pem'],'piezas'),'faltan autoridad única, política de sellado o clave del recolector');exige(c['id'] not in S.aprob,'esta versión ya está aprobada')
        for f,x in s.ficha(c).items():exige(x['calendario'] and {'fuente','cerrados','hasta'}<=set(x['calendario']),f'{f}: falta su calendario oficial')
    def aprobar(s,b):
        """anota la aprobación. No basta con anotarla: hay que sellarla antes de recoger, y el informe exige además que su huella se aporte desde fuera"""
        with s.abre() as(S,pon,ts):s.iniciada(S);s._aprobacion(S,b);return pon('aprobacion',dict(cohorte=S.cohortes[-1]['id'],documento=s.archiva(b)))
    def reales(s,S):
        """versiones en producción, con la aprobación sellada: {cohorte: suceso desde el que puntúa}"""
        return {c:n for c,(n,h) in S.aprob.items() if h in s.aprobadas and c in S.desde}
    # ---------- valores liquidativos
    def _vl(s,S,pon,ts,obs,rec):
        X=S.cohortes[-1]['id'];G=s.ficha(S.cohortes[-1]);n=[];t=hora(ts)
        for o in obs:
            exige(set(o)=={'fondo','isin','divisa','fecha','vl'},'observación incompleta');f,a=o['fondo'],o['fecha'];exige(f in G,f'fondo desconocido: {f}');exige(o['isin']==G[f]['isin'],f'{f}: el ISIN {o["isin"]} no es el del fondo');exige(o['divisa']==G[f]['divisa'],f'{f}: divisa {o["divisa"]}');d=F(a);exige(d.isoformat()==a and d.weekday()<5,f'{f} {a}: fecha no válida');exige(isinstance(o['vl'],str) and re.fullmatch(r'\d+(\.\d+)?',o['vl']),f'{f} {a}: VL no válido');v=float(o['vl']);exige(v>0,f'{f} {a}: VL no válido')
            exige(t>=cierre(a),f'{f} {a}: el mercado no había cerrado');exige(rec or a>S.fin[f],f'{f} {a}: la historia inicial está congelada; solo la ficha oficial puede corregirla');x=[o for o in S.visibles(f,a,X) if o['ok'] or not rec]
            if x and x[-1]['vl']==v:continue
            exige(not S.cerrado(f,a,X),f'{f} {a}: consta como día sin VL; usa «reabrir» y explica el motivo');exige(a>min(S.obs[f]),f'{f} {a}: anterior a la historia');p=max(k for k in S.fechas(f,X) if k<a);exige(abs(math.log(v/S.valor(f,p,X)))<.25,f'{f} {a}: cambio superior al 25 %, revisar');n.append(o)
        exige(len({(o['fondo'],o['fecha']) for o in n})==len(n),'observación repetida');n.sort(key=lambda o:(o['fecha'],o['fondo']))
        return pon('vl',dict(recogida=rec,obs=n,revisa=[[o['fondo'],o['fecha'],S.valor(o['fondo'],o['fecha'],X)] for o in n if S.visibles(o['fondo'],o['fecha'],X) and S.valor(o['fondo'],o['fecha'],X)!=float(o['vl'])])) if n else None
    def lector(s,c):
        """lector de fichas de esa versión: la copia archivada, en un proceso aparte, si ya no es la actual"""
        if c['piezas']['recolector.py']==sha((AQUI/'recolector.py').read_bytes()):return recolector.lee
        def f(x,b):
            r=json.loads(s.corre(c,'import json,base64,recolector;x,b=json.load(sys.stdin)\ntry:o=recolector.lee(x,base64.b64decode(b))\nexcept ValueError as e:o=[str(e)]\nprint(json.dumps(o))',json.dumps([x,base64.b64encode(b).decode()])))
            if isinstance(r,list):raise ValueError(r[0])
            return r
        return f
    def lee_recogida(s,c,rec):
        """comprueba firma, sello y respuestas originales de una recogida archivada y extrae los VL. Devuelve sus observaciones y los fondos sin dato"""
        P=s.politica(c['piezas']);b=s.saca(rec['recibo']);k=s.saca(c['piezas']['recolector.pem'],'piezas');exige(k,'no hay clave del recolector configurada');exige(recolector.firmado(k,b,s.saca(rec['firma'])),'la firma del recolector no es válida')
        z=s.sello(c,s.saca(rec['sello']),s.saca(rec['crl']) if rec['crl'] else None);exige(z['huella']==sha(b),'el sello no es de esta recogida');j=json.loads(b);exige(z['hora']==rec['hora'] and rec['inicio']==min([r['hora'] for r in j['respuestas']]+[z['hora']]),'hora de la recogida alterada');exige(j.get('esquema')=='recogida-1','recogida de tipo desconocido');exige(j['programa']==c['piezas']['recolector.py'],'la recogida se hizo con otra versión del recolector');G=s.ficha(c);exige([r['fondo'] for r in j['respuestas']]==list(G),'la recogida no trae los fondos previstos');o=[];n={}
        for r in j['respuestas']:
            f,x=r['fondo'],G[r['fondo']];exige(r['url']==x['fuente'],f'{f}: la URL no es la ficha oficial del fondo');h=hora(r['hora']);exige(-120<=(hora(z['hora'])-h).total_seconds()<=60*P['max_min_recogida'],f'{f}: la hora de la respuesta no cuadra con el sello')
            if 'error' in r or r['estado']!=200 or r['url_final']!=x['fuente']:n[f]='sin respuesta válida';continue
            try:v=s.lector(c)(x,s.saca(r['sha256']))
            except ValueError as e:n[f]=str(e);continue
            for a,w in v.items():exige(h>=cierre(a),f'{f} {a}: el mercado no había cerrado');o.append(dict(fondo=f,isin=x['isin'],divisa=x['divisa'],fecha=a,vl=w))
        return o,n
    def vl(s,carpeta):
        """carpeta creada por el recolector. Es la única vía que puntúa: los valores se extraen aquí de la página original, no se teclean"""
        d=pathlib.Path(carpeta);exige(d.is_dir() and all((d/k).exists() for k in('recogida.json','firma.bin','sello.tsr')),'eso no es una recogida: hacen falta recibo, firma, sello y respuestas originales')
        with s.abre() as(S,pon,ts):
            s.iniciada(S);c=S.cohortes[-1];b=(d/'recogida.json').read_bytes();p=lambda k:s.archiva((d/k).read_bytes()) if (d/k).exists() else None
            try:R=[r['sha256'] for r in json.loads(b)['respuestas'] if 'sha256' in r]
            except(ValueError,KeyError,TypeError):raise Rechazo('recogida ilegible')
            exige(recolector.firmado(s.saca(c['piezas']['recolector.pem'],'piezas') or b'-',b,(d/'firma.bin').read_bytes()),'la firma del recolector no es válida')
            for h in R:exige(re.fullmatch('[0-9a-f]{64}',h) and (d/h).exists() and s.archiva((d/h).read_bytes())==h,'falta una respuesta original o está alterada')
            q=p('crl.der');z=s.sello(c,(d/'sello.tsr').read_bytes(),s.saca(q) if q else None);rec=dict(inicio=min([r['hora'] for r in json.loads(b)['respuestas']]+[z['hora']]),recibo=s.archiva(b),firma=p('firma.bin'),sello=p('sello.tsr'),crl=q,hora=z['hora'])
            u=S.ultima(c['id'])
            if u and u['recibo']==rec['recibo']:return None
            exige(hora(z['hora'])<=hora(ts)+dt.timedelta(minutes=2),'la recogida tiene fecha futura');exige(not u or z['hora']>u['hora'],'recogida anterior a la última anotada');o,n=s.lee_recogida(c,rec);return s._vl(S,pon,ts,[x for x in o if x['fecha']>min(S.obs[x['fondo']])],dict(**rec,sin_datos=n))
    def manual(s,fondo,isin,divisa,fecha,vl,fuente):
        """apunte a mano: sirve para calcular, pero no puntúa, y las emisiones que lo usen tampoco"""
        with s.abre() as(S,pon,ts):s.iniciada(S);exige(fuente,'falta la fuente');return s._vl(S,pon,ts,[dict(fondo=fondo,isin=isin,divisa=divisa,fecha=fecha,vl=vl)],None)
    def emitir(s):
        """como mucho una emisión por fondo y último VL. Repetir la orden no cambia nada"""
        with s.abre() as(S,pon,ts):
            s.iniciada(S);M=json.loads((s.piezas/'modelos.json').read_text());c=S.cohortes[-1];X=c['id'];G=s.ficha(c);o={}
            for f in FONDOS:
                w=S.ventana(f,X);D=w['fechas'][-1];a=[e['D'] for e in S.emis if e['fondo']==f]
                if a and D<=max(a):o[f]='ya emitida';continue
                x=modelo.fila(M,G,w);modelo.valida(x['q'])
                if c['modo']=='PRODUCCION' and not x['sesiones'][-1]['fecha']<=(G[f]['calendario'] or {}).get('hasta',''):o[f]='sin calendario oficial para esas fechas: no se emite';continue
                if sum(hora(ts)<limite(z['fecha']) for z in x['sesiones'])<MINIMO:o[f]='VL atrasado: no se emite';continue
                pon('emision',dict(fondo=f,D=D,base=w['vl'][-1],entrada=sha(canon(w)),faltan=S.faltan(f,D,X),sin_origen=S.sin_origen(f,w['fechas'],X),origenes=S.origenes(f,w['fechas'],X),saltados=[k for k in w['fechas'] if a and max(a)<k<D],sesiones=[dict(**z,limite=limite(z['fecha']).strftime('%Y-%m-%dT%H:%M:%SZ')) for z in x['sesiones']],q=x['q'],p=x['p']));o[f]='emitida'
            return o
    def solicitud(s,ruta):
        """prepara la petición de sello de la última huella, que cubre todo lo anterior"""
        E=s.lee();exige(E,'registro sin iniciar');h=E[-1]['huella'];r=subprocess.run(['openssl','ts','-query','-digest',h,'-sha256','-cert','-out',str(ruta)],capture_output=True,text=True);exige(r.returncode==0,'no se pudo crear la petición');return h
    def pem(s,c):return s.saca(c['piezas']['tsa.pem'],'piezas')
    def admiten(s,S,tsr,crl):
        """versiones cuya autoridad y política aceptan este sello: solo puede cubrir emisiones de ellas"""
        r,o,m=None,[],'registro sin iniciar'
        for c in S.cohortes:
            try:r=s.sello(c,tsr,crl);o.append(c['id'])
            except Rechazo as e:m=str(e)
        exige(o,m);return r,o
    def recibo(s,tsr,crl=None):
        with s.abre() as(S,pon,ts):
            r,o=s.admiten(S,tsr,crl);exige(r['huella'] in S.h,'el sello no corresponde a ningún suceso de este registro');exige(hora(r['hora'])<=hora(ts)+dt.timedelta(minutes=2),'el sello es posterior a la hora local: revisa el reloj')
            if any(x['serie']==r['serie'] and x['huella']==r['huella'] and x['cohortes']==o for x in S.sellos):return None
            return pon('recibo',dict(**r,n=S.h.index(r['huella']),cohortes=o,tsr=base64.b64encode(tsr).decode(),crl=s.archiva(crl) if crl else None))
    def _omite(s,c,rec,f):return sorted(x['fecha'] for x in s.lee_recogida(c,rec)[0] if x['fondo']==f)
    def cierres(s):
        """anota como «sin VL» los días hábiles que la última recogida omite cuando ya trae 3 sesiones posteriores"""
        with s.abre() as(S,pon,ts):
            s.iniciada(S);o=[];X=S.cohortes[-1]['id'];u=[r for r in S.rec.values() if S.vale(r,X)];exige(u,'sin recogidas');u=u[-1];c=next(c for c in S.cohortes if c['id']==u['c'])
            for f in FONDOS:
                L=S.faltan(f,S.fechas(f,X)[-1],X);V=s._omite(c,u['rec'],f) if L else []
                for a in L:
                    if V and V[0]<a and a not in V and sum(x>a for x in V)>=3:pon('cerrado',dict(fondo=f,fecha=a,suceso=u['n']));o.append([f,a])
            return o
    def reabrir(s,f,a,motivo):
        """anula un cierre anotado. No cambia fechas objetivo ni decisiones ya tomadas"""
        with s.abre() as(S,pon,ts):s.iniciada(S);exige(f in FONDOS and S.cerrado(f,a,S.cohortes[-1]['id']),'ese día no consta como cerrado');exige(motivo,'falta el motivo');return pon('reabierto',dict(fondo=f,fecha=a,motivo=motivo))
    def version(s,motivo):
        """archiva las piezas nuevas y abre otra cohorte; la cuenta de fechas empieza de cero, también si se vuelve a unas piezas ya usadas"""
        with s.abre() as(S,pon,ts):exige(S.cohortes,'registro sin iniciar');exige(motivo,'falta el motivo');return pon('version',dict(motivo=motivo,**s.congela())) if s.actual()!=S.cohortes[-1]['piezas'] else None
    # ---------- comprobación
    def corre(s,c,codigo,entrada):
        """ejecuta código con TODAS las piezas archivadas de esa versión, en un proceso aparte"""
        with tempfile.TemporaryDirectory() as d:
            for k,h in c['piezas'].items():(pathlib.Path(d)/k).write_bytes(s.saca(h,'piezas'))
            r=subprocess.run([sys.executable,'-I','-c','import sys;sys.path.insert(0,sys.argv[1]);'+codigo,d],input=entrada,capture_output=True,text=True);exige(r.returncode==0,'la versión archivada no se puede ejecutar: '+r.stderr[-200:]);return r.stdout
    def rehace(s,c,W):
        """ejecuta la copia archivada de esa versión, en un proceso aparte"""
        return json.loads(s.corre(c,'import json,modelo;M,G=[json.loads((modelo.AQUI/k).read_text()) for k in("modelos.json","fondos.json")];print(json.dumps([modelo.fila(M,G,x) for x in json.load(sys.stdin)]))',json.dumps(W)))
    def redecide(s,c,E,n,aprobadas):
        """rehace una decisión con el evaluador, el lector de la cadena y los datos de entonces"""
        return json.loads(s.corre(c,'import json,registro;print(registro.canon(registro.repite(*[(b.encode(),a) for b,a in [json.load(sys.stdin)]][0])))',json.dumps([''.join(canon(e)+'\n' for e in E[:n]),aprobadas])))
    def verificar(s,ancla=None):
        """recorre la cadena y rehace todas las emisiones con el código archivado de su versión y los VL conocidos entonces. Lo que no se puede rehacer es un fallo"""
        E=s.lee();exige(E and E[0]['tipo']=='inicio' and sum(e['tipo']=='inicio' for e in E)==1,'inicio incorrecto');exige(not ancla or any(e['huella']==ancla for e in E),'la huella guardada fuera NO está en la cadena: registro rehecho');S=Estado();lote={};n=dict(sucesos=len(E),emisiones=0,rehechas=0,sellos=0,decisiones=0)
        for e in E:
            i,d,t=e['n'],e['datos'],e['tipo']
            if t in('inicio','version'):
                exige(set(d['piezas'])==set(PIEZAS) and d['artefactos']==sha(canon(d['piezas'])),f'suceso {i}: versión incompleta');[s.saca(h,'piezas') for h in d['piezas'].values()];exige(d['modo']==s.politica(d['piezas'])['modo'],f'suceso {i}: modo alterado')
            elif t=='vl':
                exige(d['obs'],f'suceso {i}: vacío');c=S.cohortes[-1];G=s.ficha(c);rec=d['recogida'];u=S.ultima(c['id'])
                for o in d['obs']:exige(o['isin']==G[o['fondo']]['isin'] and o['divisa']==G[o['fondo']]['divisa'] and hora(e['ts'])>=cierre(o['fecha']) and (rec or o['fecha']>S.fin[o['fondo']]),f'suceso {i}: observación no válida')
                if rec:
                    exige((not u or rec['hora']>u['hora']) and hora(rec['hora'])<=hora(e['ts'])+dt.timedelta(minutes=2),f'suceso {i}: hora de recogida no válida');x,y=s.lee_recogida(c,rec);exige(y==rec['sin_datos'] and all(o in x for o in d['obs']),f'suceso {i}: la ficha original no dice eso')
            elif t=='aprobacion':
                b=s.saca(d['documento']);exige(d['cohorte']==S.cohortes[-1]['id'],f'suceso {i}: aprobación de otra versión');s._aprobacion(S,b)
            elif t=='emision':
                f=d['fondo'];X=S.cohortes[-1]['id'];w=S.ventana(f,X);modelo.valida(d['q']);exige(all(x['D']<d['D'] for x in S.emis if x['fondo']==f),f'suceso {i}: emisión repetida');exige(d['D']==w['fechas'][-1] and d['base']==w['vl'][-1] and d['entrada']==sha(canon(w)) and d['faltan']==S.faltan(f,d['D'],X) and d['sin_origen']==S.sin_origen(f,w['fechas'],X) and d['origenes']==S.origenes(f,w['fechas'],X),f'suceso {i}: la entrada no coincide con los VL conocidos');lote.setdefault(len(S.cohortes)-1,[]).append((i,w,d));n['emisiones']+=1
            elif t=='recibo':
                r,o=s.admiten(S,base64.b64decode(d['tsr'],validate=True),s.saca(d['crl']) if d['crl'] else None);exige(r=={k:d[k] for k in r} and o==d['cohortes'] and d['n']<i and S.h[d['n']]==r['huella'],f'suceso {i}: sello alterado');n['sellos']+=1
            elif t=='cerrado':
                f,a=d['fondo'],d['fecha'];X=S.cohortes[-1]['id'];u=S.rec.get(d['suceso']);exige(u and S.vale(u,X),f'suceso {i}: cierre sin prueba válida para su versión');V=s._omite(next(c for c in S.cohortes if c['id']==u['c']),u['rec'],f);exige(not S.visibles(f,a,X) and a not in V and V[0]<a and sum(x>a for x in V)>=3,f'suceso {i}: cierre sin prueba')
            elif t=='reabierto':exige(S.cerrado(d['fondo'],d['fecha'],S.cohortes[-1]['id']),f'suceso {i}: reapertura sin cierre')
            elif t=='decision':
                c=S.cohortes[-1];A=d['aprobaciones'];exige(c['id'] in A and all(k in S.aprob and S.aprob[k][1]==h for k,h in A.items()),f'suceso {i}: decisión sin aprobación');exige(s.redecide(c,E,i,sorted(A.values()))=={k:v for k,v in d.items() if k!='aprobaciones'},f'suceso {i}: decisión alterada');n['decisiones']+=1
            else:exige(False,f'suceso {i}: tipo desconocido')
            S.aplica(e)
        for k,L in lote.items():
            R=s.rehace(S.cohortes[k],[w for _,w,_ in L]);exige(len(R)==len(L),'faltan emisiones por rehacer')
            for (i,_,d),r in zip(L,R):
                modelo.valida(r['q']);exige([(z['h'],z['fecha'],z['limite']) for z in d['sesiones']]==[(z['h'],z['fecha'],limite(z['fecha']).strftime('%Y-%m-%dT%H:%M:%SZ')) for z in r['sesiones']],f'suceso {i}: fechas objetivo alteradas');exige(set(d['p'])==set(r['p']) and all(len(d['p'][m])==H for m in r['p']),f'suceso {i}: probabilidades alteradas')
                exige(max([abs(a-b) for m in r['q'] for x,y in zip(r['q'][m],d['q'][m],strict=True) for a,b in zip(x,y,strict=True)]+[abs(a-b) for m in r['p'] for a,b in zip(r['p'][m],d['p'][m],strict=True)])<TOL,f'suceso {i}: predicción alterada');n['rehechas']+=1
        exige(n['rehechas']==n['emisiones'],'hay emisiones sin rehacer');n['ultima_huella']=E[-1]['huella'];S.reales=s.reales(S);s._S=S;return n
    def informe(s):
        """verifica primero; después, una cuenta separada por versión. Sin aprobación contrastada desde fuera, todo sale como simulación"""
        v=s.verificar();return dict(verificacion=v,cohortes=[evaluacion.resume(s._S,c) for c in s._S.cohortes])
    def decidir(s):
        """anota la decisión de la versión vigente al llegar a 250 y, si continúa, a 500 fechas. Una vez anotada no cambia"""
        s.verificar()
        with s.abre() as(S,pon,ts):
            s.iniciada(S);S.reales=s.reales(S);c=S.cohortes[-1]['id'];exige(c in S.reales,'simulación: sin una aprobación del titular contrastada desde fuera no hay decisión');d=evaluacion.decide(S,c);return pon('decision',dict(**d,aprobaciones={k:S.aprob[k][1] for k in S.reales})) if d else None
if __name__=='__main__':
    A=sys.argv[1:];ap=()
    if '--aprobadas' in A:i=A.index('--aprobadas');ap=A[i+1].split(',') if len(A)>i+1 else ();del A[i:i+2]
    if len(A)<2:sys.exit(__doc__)
    r=Registro(A[0],aprobadas=ap);c,a=A[1],A[2:];leer=lambda i=0:pathlib.Path(a[i]).read_bytes()
    try:
        if c=='iniciar':b=leer();x=r.iniciar(json.loads(b),dict(archivo=pathlib.Path(a[0]).name,sha256=sha(b)))
        elif c=='aprobar':x=r.aprobar(leer())
        elif c=='recibo':x=r.recibo(leer(),leer(1) if len(a)>1 else None)
        elif c in('vl','manual','emitir','solicitud','cierres','reabrir','version','plantilla','verificar','informe','decidir'):x=getattr(r,c)(*a)
        else:sys.exit(__doc__)
        print(json.dumps(x['huella'] if isinstance(x,dict) and 'previa' in x else x,ensure_ascii=False,indent=1))
    except Rechazo as e:sys.exit(f'RECHAZADO: {e}')
