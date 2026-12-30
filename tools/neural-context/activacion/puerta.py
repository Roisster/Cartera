"""Puerta de activación del recolector: enumera lo que falta y termina con error mientras falte algo. No lee secretos, no recoge y no cambia nada.
La confirmación del titular no es un texto: es la aprobación sellada del registro, cuya huella se guarda fuera del repositorio. Todo cuelga de ella:
aprobación → versión → fondos.json → calendarios (por huella) → documentos archivados (por huella).
Uso: python puerta.py --cadena CARPETA_DEL_REGISTRO --evidencia CARPETA. Lee del entorno APROBACION_SHA256 y RECOLECTOR_ACTIVO."""
import sys,os,json,re,hashlib,argparse,datetime as dt,pathlib,subprocess
AQUI=pathlib.Path(__file__).resolve().parent;UTC=dt.timezone.utc;HEX=re.compile('[0-9a-f]{64}')
FONDOS={'World':'IE000ZYRH0Q7','Emergentes':'IE000QAZP7L2','Small-Cap':'IE00B42W4L06','Global Bond':'IE00B18GC888'}
MARGEN=21   # días que deben quedar de calendario y de certificado
sha=lambda b:hashlib.sha256(b).hexdigest()
def fecha(x):
    try:return isinstance(x,str) and dt.date.fromisoformat(x).isoformat()==x
    except ValueError:return False
def ossl(*a,e=None):return subprocess.run(['openssl',*a],input=e,capture_output=True,env={**os.environ,'LC_ALL':'C','OPENSSL_CONF':os.devnull})
def certificado(b,ahora):
    """raíz X.509 de verdad: una sola, legible, de autoridad, firmada por sí misma y vigente"""
    if b.count(b'-----BEGIN CERTIFICATE-----')!=1 or b.count(b'-----BEGIN')!=1:return ['tsa.pem: debe contener un único certificado']
    r=ossl('x509','-noout','-startdate','-enddate','-ext','basicConstraints',e=b)
    if r.returncode:return ['tsa.pem: no es un certificado X.509 válido']
    t=r.stdout.decode();m=[];f=lambda k:dt.datetime.strptime(re.sub(' +',' ',re.search(k+r'=(.+) GMT',t)[1]),'%b %d %H:%M:%S %Y').replace(tzinfo=UTC)
    if 'CA:TRUE' not in t:m.append('tsa.pem: no es una autoridad')
    if not f('notBefore')<=ahora:m.append('tsa.pem: todavía no es válido')
    if f('notAfter')<ahora+dt.timedelta(MARGEN):m.append(f'tsa.pem: caduca en menos de {MARGEN} días')
    import tempfile
    with tempfile.NamedTemporaryFile(suffix='.pem') as p:
        p.write(b);p.flush()
        if ossl('verify','-no-CApath','-no-CAstore','-check_ss_sig','-attime',str(int(ahora.timestamp())),'-CAfile',p.name,p.name).returncode:m.append('tsa.pem: la firma del certificado no es válida')
    return m
def calendarios(G,C,huella,evidencia,hoy):
    b=[]
    for f,isin in FONDOS.items():
        c=G[f].get('calendario');p=C.get('fondos',{}).get(f,{})
        if G[f].get('isin')!=isin or p.get('isin')!=isin:b.append(f'{f}: ISIN distinto')
        if p.get('estado')!='confirmado' or p.get('confirmado') is not True:b.append(f'{f}: calendario sin confirmar')
        if p.get('dudosos')!=[]:b.append(f'{f}: quedan {len(p.get("dudosos") or [0])} días dudosos')
        if not p.get('fuentes'):b.append(f'{f}: sin fuentes')
        for k in p.get('fuentes') or []:
            x=C.get('fuentes',{}).get(k,{});h=str(x.get('sha256'));a=evidencia/h
            if not HEX.fullmatch(h) or not str(x.get('url','')).startswith('https://'):b.append(f'{f}: fuente «{k}» sin huella o dirección')
            elif not a.is_file():b.append(f'{f}: falta la copia archivada de «{k}»')
            elif sha(a.read_bytes())!=h:b.append(f'{f}: la copia de «{k}» no coincide con su huella')
        if not isinstance(c,dict):b.append(f'{f}: calendario no cargado en fondos.json');continue
        L=c.get('cerrados')
        if not c.get('fuente') or not fecha(c.get('hasta')) or not isinstance(L,list) or not L or not all(map(fecha,L)) or L!=sorted(set(L)) or any(dt.date.fromisoformat(x).weekday()>4 or x>c['hasta'] for x in L):b.append(f'{f}: calendario cargado con formato no válido');continue
        if c.get('evidencia')!=huella:b.append(f'{f}: fondos.json no cita la huella del documento de calendarios')
        if L!=p.get('cerrados') or c['hasta']!=p.get('hasta'):b.append(f'{f}: el calendario cargado no es el confirmado')
        if dt.date.fromisoformat(c['hasta'])<hoy+dt.timedelta(MARGEN):b.append(f'{f}: el calendario caduca en menos de {MARGEN} días')
    return b
def aprobacion(registro,cadena,externa,ahora):
    """usa el propio registro auditado: verifica la cadena entera y exige que la versión vigente esté aprobada, sellada y contrastada con la huella de fuera"""
    if not HEX.fullmatch(externa or ''):return ['falta la huella de la aprobación guardada fuera del repositorio']
    if cadena is None or not (cadena/'cadena.jsonl').is_file():return ['no hay registro con una aprobación sellada']
    sys.path.insert(0,str(AQUI.parent/'registro'))
    try:
        import registro as R
        r=R.Registro(cadena,lambda:ahora,registro,{externa});r.verificar();S=r._S;c=S.cohortes[-1]
        if S.h and R.hora(r.lee()[-1]['ts'])>ahora:return ['el registro tiene sucesos posteriores a la hora actual']
        if r.actual()!=c['piezas']:return ['los archivos no son los de la versión aprobada']
        if c['modo']!='PRODUCCION':return ['la versión vigente es de simulación']
        if c['id'] not in S.reales:return ['la versión vigente no tiene aprobación sellada que coincida con la huella externa']
        if R.hora(S.desde[c['id']])>=ahora:return ['el sello de la aprobación no es anterior a la hora actual']
        return []
    except Exception as e:return ['el registro no se puede verificar: '+(str(e) if type(e).__name__=='Rechazo' else type(e).__name__)[:160]]
    finally:sys.path.pop(0)
def entorno(E):
    """control de producción: solo la tarea de GitHub en main, con el interruptor del titular"""
    b=[]
    if E.get('GITHUB_ACTIONS')!='true' or E.get('GITHUB_REF')!='refs/heads/main' or E.get('GITHUB_EVENT_NAME')!='schedule':b.append('no es la tarea programada de GitHub en main')
    if E.get('RECOLECTOR_ACTIVO')!='si':b.append('el titular no ha encendido el recolector')
    return b
def bloqueos(registro,doc,cadena,evidencia,E,ahora):
    try:G,P,D=json.loads((registro/'fondos.json').read_bytes()),json.loads((registro/'politica.json').read_bytes()),doc.read_bytes();C=json.loads(D)
    except (OSError,ValueError) as e:return [f'archivo ilegible: {type(e).__name__}']
    if set(G)!=set(FONDOS):return ['fondos distintos de los cuatro previstos']
    b=calendarios(G,C,sha(D),evidencia,ahora.date())
    if P.get('modo')!='PRODUCCION':b.append('política en modo '+str(P.get('modo')))
    if not P.get('politicas_sello'):b.append('sin política de sellado admitida')
    if P.get('exige_crl') is not True:b.append('no se exige lista de revocación')
    t,k=((registro/n).read_bytes() if (registro/n).is_file() else b'' for n in('tsa.pem','recolector.pem'))
    if b'PRIVATE KEY' in t+k:b.append('HAY UNA CLAVE PRIVADA EN EL REPOSITORIO')
    b+=certificado(t,ahora) if t.strip() else ['falta tsa.pem (certificado raíz de la autoridad de sellado)']
    if not k.strip():b.append('falta recolector.pem (clave pública del recolector)')
    else:
        r=ossl('pkey','-pubin','-noout','-text',e=k)
        if r.returncode or b'ED25519' not in r.stdout.upper():b.append('recolector.pem no es una clave pública Ed25519')
    return b+aprobacion(registro,cadena,E.get('APROBACION_SHA256'),ahora)+entorno(E)
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--cadena',type=pathlib.Path);a.add_argument('--evidencia',type=pathlib.Path,default=AQUI/'evidencia');x=a.parse_args()
    b=bloqueos(AQUI.parent/'registro',AQUI/'calendarios_2027.json',x.cadena,x.evidencia,os.environ,dt.datetime.now(UTC));print(json.dumps({'abierta':not b,'bloqueos':b},ensure_ascii=False,indent=1));sys.exit(1 if b else 0)
