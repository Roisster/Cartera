"""Autoridad de sellado, recolector y fichas INVENTADOS, solo para las pruebas: firma sellos RFC 3161 con la hora que se le pida e imita el formato de las dos webs."""
import subprocess,pathlib,datetime as dt,re,recolector
def tlv(t,b):n=len(b);return bytes([t])+(bytes([n]) if n<128 else (lambda x:bytes([128+len(x)])+x)(n.to_bytes((n.bit_length()+7)//8,'big')))+b
def ent(n):b=n.to_bytes(n.bit_length()//8+1,'big');return tlv(2,b)
class TSA:
    def __init__(s,d,nombre='TSA de prueba',uso='critical,timeStamping'):
        s.d=pathlib.Path(d);s.d.mkdir(parents=True,exist_ok=True);s.n=0;r=lambda *a:subprocess.run(['openssl',*a],cwd=s.d,check=True,capture_output=True)
        (s.d/'i.txt').write_text('');(s.d/'num').write_text('01')
        (s.d/'c.cnf').write_text(f"[ca]\ndefault_ca=x\n[x]\ndir=.\ndatabase=i.txt\nserial=num\nnew_certs_dir=.\ndefault_md=sha256\npolicy=p\nunique_subject=no\n[p]\ncommonName=supplied\n[req]\ndistinguished_name=q\n[q]\n[raiz]\nbasicConstraints=critical,CA:TRUE\nsubjectKeyIdentifier=hash\n[tsa]\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage={uso}\nsubjectKeyIdentifier=hash\n")
        t=['-startdate','20250101000000Z','-enddate','20400101000000Z','-batch','-notext']
        for k,e in(('raiz','raiz'),('tsa','tsa')):
            r('req','-new','-newkey','rsa:2048','-nodes','-keyout',k+'.key','-out',k+'.csr','-subj',f'/CN={nombre} {k}','-config','c.cnf');r('ca','-config','c.cnf',*t,'-extensions',e,'-in',k+'.csr','-out',k+'.pem',*(['-selfsign','-keyfile','raiz.key'] if k=='raiz' else ['-cert','raiz.pem','-keyfile','raiz.key']))
        s.r=r;s.pem=(s.d/'raiz.pem').read_bytes();s.crl=s.lista()
    def lista(s,revoca=False):
        if revoca:s.r('ca','-config','c.cnf','-revoke','tsa.pem','-cert','raiz.pem','-keyfile','raiz.key')
        s.r('ca','-config','c.cnf','-gencrl','-cert','raiz.pem','-keyfile','raiz.key','-crl_lastupdate','20250102000000Z','-crl_nextupdate','20390101000000Z','-out','crl.pem');return (s.d/'crl.pem').read_bytes()
    def sella(s,huella,hora):
        s.n+=1;sha=bytes.fromhex('300d06096086480165030402010500');i=tlv(0x30,ent(1)+bytes.fromhex('06042a030401')+tlv(0x30,sha+tlv(4,bytes.fromhex(huella)))+ent(s.n)+tlv(0x18,hora.astimezone(dt.timezone.utc).strftime('%Y%m%d%H%M%SZ').encode()));(s.d/'i.der').write_bytes(i)
        c=subprocess.run(['openssl','cms','-sign','-binary','-cades','-md','sha256','-nodetach','-econtent_type','1.2.840.113549.1.9.16.1.4','-in','i.der','-signer','tsa.pem','-inkey','tsa.key','-outform','DER'],cwd=s.d,check=True,capture_output=True).stdout
        return tlv(0x30,tlv(0x30,ent(0))+c)
class Recolector:
    """fabrica recogidas firmadas a partir de VL inventados"""
    def __init__(s,d,tsa):s.d=pathlib.Path(d);s.d.mkdir(parents=True,exist_ok=True);s.tsa=tsa;s.k=s.d/'clave.pem';s.n=0;subprocess.run(['openssl','genpkey','-algorithm','ed25519','-out',s.k],check=True,capture_output=True);s.pub=subprocess.run(['openssl','pkey','-in',s.k,'-pubout'],check=True,capture_output=True).stdout
    def recoge(s,G,V,hora,cambia=lambda url,b:b,sello=None,clave=None):
        s.n+=1;P={G[f]['fuente']:pagina(G[f],v) for f,v in V.items()}
        def baja(u):
            if u not in P:raise OSError('sin respuesta')
            return 200,u,{},cambia(u,P[u])
        return recolector.recoge(s.d/str(s.n),G,clave or s.k,lambda h:s.tsa.sella(h,sello or hora),lambda:s.tsa.crl,baja,lambda:hora)
def pagina(x,v):
    v=sorted(v.items());F=dt.date.fromisoformat
    if 'blackrock' in x['fuente']:return (f'<script>var currencyCode = "{x["divisa"]}";\nvar navData = ['+','.join('{x:Date.UTC(%d,%d,%d),y:Number((%s).toFixed(2)),formattedX: "z"}'%(F(a).year,F(a).month-1,F(a).day,b) for a,b in v)+f'];</script><div class="product-data-item col-isin ">\n<div class="caption" data-label="">\nISIN\n<div class="as-of-date">\n</div>\n</div>\n<div class="data">\n{x["isin"]}\n</div>').encode()
    return (f'<meta name="isin" content="{x["isin"]}"><span data-search-id="isin">{x["isin"]}</span><europe-core-historical-prices a=""><table><tr><th>Date</th><th> NAV ({x["divisa"]}) </th></tr>'+''.join(f'<tr><th> {F(a).strftime("%d %b %Y")} </th><td> €{b} </td></tr>' for a,b in v[::-1])+'</table></europe-core-historical-prices>').encode()
