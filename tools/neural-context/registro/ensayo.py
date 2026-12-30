"""ENSAYOS, no pruebas reales. Todo es SIMULACIÓN y ninguna fecha cuenta.
python ensayo.py captura historia.json CARPETA · una recogida de hoy: páginas y sellos auténticos (freetsa.org), clave de recolector de usar y tirar.
python ensayo.py largo serie.json 1|2|3 CARPETA · VL pasados con páginas, recolector y autoridad inventados; el número es el retraso en días de World y Emergentes."""
import sys,json,shutil,pathlib,subprocess,time,datetime as dt,registro as r,recolector,sello_prueba
def monta(d,pem,pub,oid):
    d.mkdir(parents=True);z=d/'pz';z.mkdir();[shutil.copy(r.AQUI/k,z/k) for k in r.PIEZAS];(z/'tsa.pem').write_bytes(pem);(z/'recolector.pem').write_bytes(pub);(z/'politica.json').write_text(json.dumps(dict(modo='SIMULACION',politicas_sello=[oid],exige_crl=True,max_min_recogida=15)));return z
def cuenta(R,t0):
    print('preparado en',round(time.time()-t0),'s · cadena',R.ruta.stat().st_size//1024,'KB · archivo',sum(p.stat().st_size for p in R.art.rglob('*') if p.is_file())//2**20,'MB');t0=time.time();i=R.informe();print(i['verificacion'],round(time.time()-t0,1),'s');k=i['cohortes'][0];print({a:b for a,b in k.items() if a not in('casillas_simuladas','cohorte','artefactos')});return k
if __name__=='__main__':
    m,h=sys.argv[1],json.load(open(sys.argv[2]));d=pathlib.Path(sys.argv[-1]);t0=time.time();G=json.loads((r.AQUI/'fondos.json').read_text())
    if m=='captura':
        S=r.AQUI/'sello_real';d.mkdir();C=sello_prueba.Recolector(d/'clave',None);z=monta(d/'x',(S/'freetsa.pem').read_bytes(),C.pub,'1.2.3.4.1');R=r.Registro(d/'reg',piezas=z);R.iniciar(h,'ENSAYO');T=recolector.pide('https://freetsa.org/tsr');L=lambda:recolector.baja('https://freetsa.org/crl/root_ca.crl')[3];c=recolector.recoge(d/'recogida',G,C.k,T,L);j=json.loads((c/'recogida.json').read_text())
        for o in j['respuestas']:print(o['fondo'],o['hora'],o.get('estado'),o.get('bytes'),'bytes',o.get('sha256','')[:16],o.get('error',''))
        e=R.vl(c);print('sello de la recogida',e['datos']['recogida']['hora'],'· fondos sin dato',e['datos']['recogida']['sin_datos'],'· VL leídos',{f:sum(o['fondo']==f for o in e['datos']['obs']) for f in r.FONDOS},'· distintos de la historia',e['datos']['revisa']);print('cierres',R.cierres(),'·',R.emitir())
        for e in R.lee():
            if e['tipo']=='emision':x=e['datos'];print(x['fondo'],'· último VL',x['D'],x['base'],'· objetivos',[z['fecha'] for z in x['sesiones']],'· sin origen',x['sin_origen'])
        q=d/'q.tsq';H=R.solicitud(q);e=R.recibo(T(H),L());print('sello de la emisión',e['datos']['hora']);cuenta(R,t0);sys.exit()
    lag=int(sys.argv[3]);T=sello_prueba.TSA(d/'tsa');C=sello_prueba.Recolector(d/'rec',T);z=monta(d/'x',T.pem,C.pub,'1.2.3.4.1');t=[dt.datetime(2026,8,17,5,15,tzinfo=r.UTC)];R=r.Registro(d/'reg',lambda:t[0],z);R.iniciar({f:[[a,round(v,6)] for a,v in s if a<='2026-08-14'] for f,s in h.items()},'ENSAYO');x=r.F('2026-08-17')
    while x<=r.F('2026-12-22'):
        t[0]=dt.datetime.combine(x,dt.time(5,15),r.UTC)
        if x.weekday()<5:
            hab=[z for z in(x-dt.timedelta(i) for i in range(1,12)) if z.weekday()<5];u={f:hab[(lag if i<2 else 1)-1].isoformat() for i,f in enumerate(r.FONDOS)};c=C.recoge(G,{f:{a:round(v,6) for a,v in h[f] if '2026-08-03'<=a<=u[f]} for f in r.FONDOS},t[0]);R.vl(c);shutil.rmtree(c);R.cierres()
            if 'emitida' in R.emitir().values():R.recibo(T.sella(R.solicitud(d/'q'),t[0]),T.crl)
        x+=dt.timedelta(1)
    a=R.ruta.read_bytes();R.emitir();R.cierres();assert a==R.ruta.read_bytes();print('retraso',lag);k=cuenta(R,t0);print('por sesión, World',{c['h']:c['n'] for c in k['casillas_simuladas'] if c['fondo']=='World' and c['modelo']=='precio'})
