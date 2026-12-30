"""Puerta de activación: enumera lo que falta y termina con error mientras falte algo. No lee secretos, no recoge nada y no cambia nada.
Uso: python puerta.py [--hoy AAAA-MM-DD] [--registro CARPETA] [--calendarios FICHERO]"""
import sys,json,re,hashlib,argparse,datetime as dt,pathlib,subprocess
AQUI=pathlib.Path(__file__).resolve().parent
FONDOS={'World':'IE000ZYRH0Q7','Emergentes':'IE000QAZP7L2','Small-Cap':'IE00B42W4L06','Global Bond':'IE00B18GC888'}
MARGEN=21   # días que el calendario debe cubrir por delante
def fecha(x):
    try:return isinstance(x,str) and dt.date.fromisoformat(x).isoformat()==x
    except ValueError:return False
def bloqueos(registro,calendarios,hoy):
    b=[];lee=lambda p:json.loads(pathlib.Path(p).read_text())
    try:G,P,C=lee(registro/'fondos.json'),lee(registro/'politica.json'),lee(calendarios)
    except Exception as e:return [f'archivo ilegible: {type(e).__name__}']
    if set(G)!=set(FONDOS):return ['fondos distintos de los cuatro previstos']
    for f,isin in FONDOS.items():
        c=G[f].get('calendario');p=C.get('fondos',{}).get(f,{})
        if G[f].get('isin')!=isin or p.get('isin')!=isin:b.append(f'{f}: ISIN distinto')
        if p.get('confirmado') is not True or not p.get('confirmado_por') or not fecha(p.get('confirmado_el')):b.append(f'{f}: calendario sin confirmar por el titular')
        if p.get('dudosos'):b.append(f'{f}: quedan {len(p["dudosos"])} días dudosos')
        u=[C.get('fuentes',{}).get(k,{}) for k in p.get('fuentes',[])]
        if not u or any(not re.fullmatch('[0-9a-f]{64}',str(x.get('sha256'))) or not str(x.get('url','')).startswith('https://') for x in u):b.append(f'{f}: hay fuentes sin copia archivada y huella')
        if not isinstance(c,dict):b.append(f'{f}: calendario no cargado en fondos.json');continue
        if not all(c.get(k) for k in('fuente','cerrados','hasta')) or not fecha(c['hasta']) or not isinstance(c['cerrados'],list) or not all(map(fecha,c['cerrados'])):b.append(f'{f}: calendario cargado con formato no válido');continue
        if sorted(c['cerrados'])!=sorted(p.get('cerrados',[])) or c['hasta']!=p.get('hasta'):b.append(f'{f}: el calendario cargado no es el confirmado')
        if dt.date.fromisoformat(c['hasta'])<hoy+dt.timedelta(MARGEN):b.append(f'{f}: el calendario caduca en menos de {MARGEN} días')
    if P.get('modo')!='PRODUCCION':b.append('política en modo '+str(P.get('modo')))
    if not P.get('politicas_sello'):b.append('sin política de sellado admitida')
    if P.get('exige_crl') is not True:b.append('no se exige lista de revocación')
    for n,q in(('tsa.pem','certificado raíz de la autoridad de sellado'),('recolector.pem','clave pública del recolector')):
        t=(registro/n).read_text() if (registro/n).exists() else ''
        if 'PRIVATE KEY' in t:b.append(f'{n}: CONTIENE UNA CLAVE PRIVADA')
        elif '-----BEGIN' not in t:b.append(f'falta {n} ({q})')
    if (registro/'recolector.pem').exists() and '-----BEGIN' in (registro/'recolector.pem').read_text():
        r=subprocess.run(['openssl','pkey','-pubin','-in',str(registro/'recolector.pem'),'-noout','-text'],capture_output=True,text=True)
        if r.returncode or 'ED25519' not in r.stdout.upper():b.append('recolector.pem no es una clave pública Ed25519')
    return b
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--hoy',type=dt.date.fromisoformat,default=dt.datetime.now(dt.timezone.utc).date());a.add_argument('--registro',type=pathlib.Path,default=AQUI.parent/'registro');a.add_argument('--calendarios',type=pathlib.Path,default=AQUI/'calendarios_2027.json');x=a.parse_args()
    b=bloqueos(x.registro,x.calendarios,x.hoy);print(json.dumps({'abierta':not b,'bloqueos':b},ensure_ascii=False,indent=1));sys.exit(1 if b else 0)
