"""Recolector: guarda la respuesta original de cada ficha oficial y firma un recibo. BORRADOR: no está programado en ningún sitio.
  python recolector.py CARPETA_NUEVA clave_privada.pem https://freetsa.org/tsr https://freetsa.org/crl/root_ca.crl
La carpeta contiene recogida.json (URL, estado, hora y huella de cada respuesta), firma.bin (Ed25519), sello.tsr (RFC 3161 sobre recogida.json), crl.der y una copia exacta de cada respuesta con su huella como nombre.
Lo que prueba: quien tiene la clave del recolector declaró haber recibido esos bytes de esa URL, y existían a la hora del sello. No prueba por criptografía que los enviara la gestora: HTTPS no deja una prueba que se pueda enseñar a terceros."""
import sys,json,re,hashlib,pathlib,subprocess,tempfile,datetime as dt,urllib.request as red
AQUI=pathlib.Path(__file__).parent;UTC=dt.timezone.utc;NAV={'User-Agent':'Mozilla/5.0 (compatible; lector-vl/1.0)'};sha=lambda b:hashlib.sha256(b).hexdigest()
def lee(x,b):
    """VL de una ficha oficial: {fecha: valor tal como está escrito}. x: ISIN, divisa y fuente. Falla si la página no es exactamente la de esa clase"""
    def exige(c,m):
        if not c:raise ValueError(m)
    s=b.decode('utf-8-sig');i=x['isin'];casa=x['fuente'].split('/')[2]
    if casa=='www.blackrock.com':
        exige(re.findall(r'<div class="product-data-item col-isin[^>]*>\s*<div class="caption"[^>]*>\s*ISIN\s*<div class="as-of-date"[^>]*>.*?</div>\s*</div>\s*<div class="data">\s*(\w+)\s*</div>',s,re.S)==[i],'el ISIN de la ficha no es el del fondo');exige(set(re.findall(r'var currencyCode = "(\w+)"',s))=={x['divisa']},'divisa distinta');t=re.findall(r'var navData = \[(.*?)\];',s,re.S);exige(len(t)==1,'sin serie de VL')
        r=[(dt.date(int(y),int(m)+1,int(d)),v) for y,m,d,v in re.findall(r'\{x:Date\.UTC\((\d+),(\d+),(\d+)\),y:Number\(\(([\d.]+)\)\.toFixed',t[0])];exige(len(r)==t[0].count('{x:'),'serie incompleta')
    elif casa=='www.ch.vanguard':
        exige(re.findall(r'<meta name="isin" content="(\w+)"',s)==[i] and set(re.findall(r'data-search-id="isin">(\w+)<',s))=={i},'el ISIN de la ficha no es el del fondo');t=re.findall(r'<europe-core-historical-prices .*?</europe-core-historical-prices>',s,re.S);exige(len(t)==1,'sin tabla de VL');exige(re.findall(r'NAV \((\w+)\)',t[0])==[x['divisa']],'divisa distinta')
        f=[' '.join(re.sub('<[^>]*>',' ',z).split()) for z in re.findall(r'<tr.*?</tr>',t[0],re.S)][1:];g=[re.fullmatch(r'(\d{1,2} \w{3} \d{4}) €([\d,]+\.\d+)',z) for z in f];exige(all(g),'fila ilegible');r=[(dt.datetime.strptime(z[1],'%d %b %Y').date(),z[2].replace(',','')) for z in g]
    else:raise ValueError('no hay lector para esa web')
    o={}
    for d,v in r:exige(o.setdefault(d.isoformat(),v)==v,'fecha repetida con dos valores')
    exige(len(o)>=3,'sin serie');return dict(sorted(o.items()))
def firma(clave,b):
    with tempfile.NamedTemporaryFile() as f:f.write(b);f.flush();return subprocess.run(['openssl','pkeyutl','-sign','-rawin','-inkey',str(clave),'-in',f.name],check=True,capture_output=True).stdout
def firmado(publica,b,s):
    with tempfile.TemporaryDirectory() as d:
        d=pathlib.Path(d);(d/'p').write_bytes(publica);(d/'b').write_bytes(b);(d/'s').write_bytes(s);r=subprocess.run(['openssl','pkeyutl','-verify','-rawin','-pubin','-inkey',str(d/'p'),'-in',str(d/'b'),'-sigfile',str(d/'s')],capture_output=True,text=True);return r.returncode==0 and 'Verified Successfully' in r.stdout
def baja(url,datos=None,tipo=None):
    with red.urlopen(red.Request(url,datos,{**NAV,**({'Content-Type':tipo} if tipo else {})}),timeout=40) as r:return r.status,r.url,{k.lower():v for k,v in r.headers.items() if k.lower() in('date','etag','last-modified','content-type')},r.read(20_000_000)
def recoge(dest,G,clave,sella,crl=None,baja=baja,ahora=lambda:dt.datetime.now(UTC)):
    """sella: huella -> respuesta RFC 3161. Un fondo que falla queda anotado y no bloquea a los demás"""
    d=pathlib.Path(dest);d.mkdir(parents=True);R=[]
    for f,x in G.items():
        o=dict(fondo=f,url=x['fuente'])
        try:e,u,c,b=baja(x['fuente']);(d/sha(b)).write_bytes(b);o.update(estado=e,url_final=u,cabeceras=c,sha256=sha(b),bytes=len(b))
        except OSError as m:o['error']=str(m)[:120]
        o['hora']=ahora().strftime('%Y-%m-%dT%H:%M:%SZ');R.append(o)
    b=json.dumps(dict(esquema='recogida-1',programa=sha(pathlib.Path(__file__).read_bytes()),respuestas=R),ensure_ascii=False,indent=1).encode();(d/'recogida.json').write_bytes(b);(d/'firma.bin').write_bytes(firma(clave,b));(d/'sello.tsr').write_bytes(sella(sha(b)))
    if crl:(d/'crl.der').write_bytes(crl())
    return d
def pide(url):
    """sellador por internet: solo envía una huella"""
    def f(h):
        q=subprocess.run(['openssl','ts','-query','-digest',h,'-sha256','-cert'],check=True,capture_output=True).stdout;return baja(url,q,'application/timestamp-query')[3]
    return f
if __name__=='__main__':
    if len(sys.argv)!=5:sys.exit(__doc__)
    d,k,t,c=sys.argv[1:];recoge(d,json.loads((AQUI/'fondos.json').read_text()),k,pide(t),lambda:baja(c)[3]);print(json.dumps([{a:o.get(a) for a in('fondo','estado','sha256','error')} for o in json.loads((pathlib.Path(d)/'recogida.json').read_text())['respuestas']],indent=1))
