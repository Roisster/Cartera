"""python prueba_puerta.py · La puerta con certificados, sellos, firmas y registro que se verifican de verdad. Autoridad, calendarios y documentos inventados solo para la prueba."""
import sys,pathlib,json,shutil,tempfile,unittest,datetime as dt,subprocess,os
AQUI=pathlib.Path(__file__).resolve().parent;REG=AQUI.parent/'registro';sys.path[:0]=[str(AQUI),str(REG)]
import puerta as p,registro as r,sello_prueba,numpy as np
U=dt.timezone.utc;T=dt.datetime(2027,1,5,5,0,tzinfo=U);ENT=dict(GITHUB_ACTIONS='true',GITHUB_REF='refs/heads/main',GITHUB_EVENT_NAME='schedule',RECOLECTOR_ACTIVO='si')
B=pathlib.Path(tempfile.mkdtemp());TSA=sello_prueba.TSA(B/'tsa');OTRA=sello_prueba.TSA(B/'otra','Otra');REC=sello_prueba.Recolector(B/'rec',TSA)
def historia():
    d=[];x=r.F('2027-01-04')
    while len(d)<300:
        if r.habil(x):d.append(x.isoformat())
        x-=dt.timedelta(1)
    g=np.random.default_rng(1);return {f:[[a,round(float(b),4)] for a,b in zip(d[::-1],100*np.exp(np.cumsum(g.normal(0,.009,300))))] for f in r.FONDOS}
class Puerta(unittest.TestCase):
    def monta(s,documento=None,fondos=None,firma=TSA,aprueba=True,sella=True,hora=T,politica=None,tsa=None):
        """instalación completa y correcta, salvo lo que cada caso estropea antes de aprobar"""
        s.d=pathlib.Path(tempfile.mkdtemp(dir=B));s.z=s.d/'registro';shutil.copytree(REG,s.z,ignore=shutil.ignore_patterns('__pycache__','ensayo*','sello_real'));s.ev=s.d/'evidencia';s.ev.mkdir();C=json.loads((AQUI/'calendarios_2027.json').read_text())
        for k,x in C['fuentes'].items():b=('documento de prueba '+k).encode();x['sha256']=p.sha(b);(s.ev/x['sha256']).write_bytes(b)
        for x in C['fondos'].values():x.update(estado='confirmado',confirmado=True,dudosos=[])
        if documento:documento(C)
        s.doc=s.d/'cal.json';s.doc.write_text(json.dumps(C));G=json.loads((REG/'fondos.json').read_text())
        for f,x in G.items():x['calendario']=dict(fuente='prueba',cerrados=C['fondos'][f]['cerrados'],hasta=C['fondos'][f]['hasta'],evidencia=p.sha(s.doc.read_bytes()))
        if fondos:fondos(G)
        (s.z/'fondos.json').write_text(json.dumps(G));(s.z/'politica.json').write_text(json.dumps({**dict(modo='PRODUCCION',politicas_sello=['1.2.3.4.1'],exige_crl=True,max_min_recogida=15),**(politica or {})}));(s.z/'tsa.pem').write_bytes(tsa or TSA.pem);(s.z/'recolector.pem').write_bytes(REC.pub)
        s.c=s.d/'cadena';s.t=hora;R=s.R=r.Registro(s.c,lambda:s.t,s.z);R.iniciar(historia(),'prueba');s.h='0'*64
        if aprueba:
            b=json.dumps(R.plantilla()).encode();R.aprobar(b);s.h=p.sha(b)
            if sella:R.recibo(firma.sella(R.solicitud(s.d/'q'),s.t),firma.crl)
        s.t+=dt.timedelta(minutes=10);return s
    def mira(s,E=None,ahora=None):return p.bloqueos(s.z,s.doc,s.c,s.ev,{**ENT,'APROBACION_SHA256':s.h,**(E or {})},ahora or s.t)
    def no(s,texto,b):s.assertTrue(any(texto in x for x in b),(texto,b))
    def test_control_positivo(s):s.monta();s.assertEqual(s.mira(),[])
    def test_auditoria_certificado_inexistente(s):
        """el caso de la auditoría de 4721c2f: cabecera de certificado sin certificado, huellas inventadas y confirmación de texto"""
        s.monta(aprueba=False,documento=lambda C:[x.update(sha256='a'*64) for x in C['fuentes'].values()],tsa=b'-----BEGIN CERTIFICATE-----');b=s.mira();s.no('no es un certificado X.509',b);s.no('falta la copia archivada',b);s.no('aprobación sellada',b)
    def test_certificado(s):
        s.assertEqual(p.certificado(TSA.pem,T),[]);s.assertEqual(p.certificado((REG/'sello_real/freetsa.pem').read_bytes(),dt.datetime(2026,12,30,tzinfo=U)),[])
        s.no('único',p.certificado(TSA.pem+OTRA.pem,T));s.no('autoridad',p.certificado((TSA.d/'tsa.pem').read_bytes(),T));s.no('caduca',p.certificado(TSA.pem,dt.datetime(2039,12,25,tzinfo=U)));s.no('todavía',p.certificado(TSA.pem,dt.datetime(2024,1,1,tzinfo=U)))
        L=TSA.pem.decode().split('\n');i=len(L)-4;L[i]=('B' if L[i][5]!='B' else 'C').join([L[i][:5],L[i][6:]]);s.assertTrue(p.certificado('\n'.join(L).encode(),T))
    def test_evidencia(s):
        s.monta();h=s.ev/p.sha(b'documento de prueba lse');b=h.read_bytes();h.write_bytes(b+b'x');s.no('no coincide con su huella',s.mira());h.unlink();s.no('falta la copia archivada',s.mira());h.write_bytes(b);s.assertEqual(s.mira(),[])
        s.doc.write_text(s.doc.read_text()+' ');s.no('no cita la huella',s.mira())
    def test_calendario(s):
        def en(f,**k):return lambda C:C['fondos'][f].update(k)
        s.monta(en('World',confirmado=False));s.no('World: calendario sin confirmar',s.mira());s.monta(en('World',confirmado='true'));s.no('World: calendario sin confirmar',s.mira());s.monta(en('Emergentes',dudosos=['2027-12-31']));s.no('dudosos',s.mira())
        s.monta(fondos=lambda G:G['Small-Cap']['calendario'].update(cerrados=['2027-01-01']));s.no('no es el confirmado',s.mira());s.monta(fondos=lambda G:G['World']['calendario'].update(cerrados=['2027-01-02']));s.no('formato no válido',s.mira())
        s.monta(fondos=lambda G:G['World'].update(calendario=None),aprueba=False);s.no('no cargado',s.mira());s.assertRaises(r.Rechazo,s.R.aprobar,json.dumps(s.R.plantilla()).encode());s.monta();s.no('calendario caduca',s.mira(ahora=dt.datetime(2027,12,20,tzinfo=U)))
    def test_aprobacion_sellada_antes_de_la_clave(s):
        s.monta(aprueba=False);s.no('no tiene aprobación sellada',s.mira());s.monta(sella=False);s.no('no tiene aprobación sellada',s.mira())
        s.monta();s.no('no tiene aprobación sellada',s.mira({'APROBACION_SHA256':'b'*64}));s.no('huella de la aprobación',s.mira({'APROBACION_SHA256':''}));s.no('posteriores',s.mira(ahora=T-dt.timedelta(minutes=5)))
        s.assertRaises(r.Rechazo,s.monta,firma=OTRA)
    def test_archivos_distintos_de_los_aprobados(s):
        s.monta();q=s.z/'recolector.py';q.write_text(q.read_text()+'#\n');s.no('no son los de la versión aprobada',s.mira());s.monta();(s.z/'recolector.pem').write_bytes(sello_prueba.Recolector(s.d/'o',TSA).pub);s.no('no son los de la versión aprobada',s.mira())
    def test_registro_alterado(s):
        s.monta();c=s.c/'cadena.jsonl';b=c.read_text();c.write_text(b.replace('"prueba"','"otra"',1));s.no('no se puede verificar',s.mira());c.write_text(b);s.assertEqual(s.mira(),[]);c.unlink();s.no('no hay registro',s.mira())
    def test_politica_y_claves(s):
        s.monta(aprueba=False,politica=dict(modo='SIMULACION'));b=s.mira();s.no('modo SIMULACION',b);s.no('de simulación',b);s.monta(aprueba=False,politica=dict(exige_crl=False));s.no('revocación',s.mira());s.monta(aprueba=False,politica=dict(politicas_sello=[]));s.no('política de sellado',s.mira())
        s.monta();(s.z/'recolector.pem').write_bytes(REC.k.read_bytes());s.no('CLAVE PRIVADA',s.mira());(s.z/'recolector.pem').write_bytes(b'-----BEGIN PUBLIC KEY-----');s.no('Ed25519',s.mira())
    def test_control_de_produccion(s):
        s.monta()
        for k,v in dict(GITHUB_ACTIONS='',GITHUB_REF='refs/heads/otra',GITHUB_EVENT_NAME='pull_request').items():s.no('tarea programada',s.mira({k:v}))
        for v in('','no','true'):s.no('encendido',s.mira({'RECOLECTOR_ACTIVO':v}))
    def test_hoy_esta_cerrada(s):
        q=subprocess.run([sys.executable,str(AQUI/'puerta.py')],capture_output=True,text=True,env={**os.environ,**ENT,'APROBACION_SHA256':'a'*64});b=json.loads(q.stdout)['bloqueos'];s.assertEqual(q.returncode,1)
        for f in p.FONDOS:s.no(f+': calendario sin confirmar',b)
        for t in('SIMULACION','falta tsa.pem','falta recolector.pem','no hay registro'):s.no(t,b)
if __name__=='__main__':
    try:unittest.main()
    finally:shutil.rmtree(B,ignore_errors=True)
