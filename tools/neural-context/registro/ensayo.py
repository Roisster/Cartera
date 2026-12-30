import sys;sys.path.insert(0,'/home/user/cartera/tools/neural-context/registro');import registro as r,sello_prueba,json,subprocess,datetime as dt,shutil,pathlib,time
m=sys.argv[1];d=pathlib.Path('/tmp/w/ens_'+m);shutil.rmtree(d,ignore_errors=True);d.mkdir();T=sello_prueba.TSA(d/'tsa');pz=d/'pz';pz.mkdir()
for k in r.PIEZAS:shutil.copy(r.AQUI/k,pz/k)
(pz/'tsa.pem').write_bytes(T.pem);G=json.loads((pz/'fondos.json').read_text());c=lambda:None;R=r.Registro(d/'reg',lambda:c.t,pz);t0=time.time()
def paso(b):
    v=R.vl(b);R.cierres();e=R.emitir()
    if 'emitida' in e.values():R.recibo(T.sella(R.solicitud(d/'q'),c.t))
    return v,e
if m=='oficial':      # documentos oficiales reales, con la hora a la que se generaron
    H=json.load(open('/tmp/w/hist_real.json'));git=lambda *a:subprocess.run(['git','-C','/home/user/cartera',*a],capture_output=True,check=True).stdout;L=[git('show',h+':precios.json') for h in git('log','--reverse','--format=%H','origin/xp-series-110','--','precios.json').decode().split()];h=lambda b:dt.datetime.fromisoformat(json.loads(b)['generated']);c.t=h(L[0]);R.iniciar(H,'ENSAYO')
    for b in L:
        c.t=max(c.t,h(b))
        try:v,e=paso(b);print(c.t.isoformat()[:16],'VL nuevos',len(v['datos']['obs']) if v else 0,e)
        except r.Rechazo as x:print(c.t.isoformat()[:16],'RECHAZADO',x)
    for e in R.lee():
        if e['tipo']=='emision':x=e['datos'];print(x['fondo'],'D',x['D'],'emitida',e['ts'],'a tiempo',[z['fecha'] for z in x['sesiones'] if e['ts']<z['limite']])
else:
    lag=int(m);S=json.load(open('/tmp/w/serie_real.json'));ini='2026-08-14';H={f:[[a,round(v,6)] for a,v in s if a<=ini] for f,s in S.items()};c.t=dt.datetime(2026,8,17,5,15,tzinfo=r.UTC);R.iniciar(H,'ENSAYO');x=r.F('2026-08-17')
    while x<=r.F('2026-12-22'):
        c.t=dt.datetime.combine(x,dt.time(5,15),r.UTC)
        if x.weekday()<5:
            hab=[z for z in (x-dt.timedelta(i) for i in range(1,12)) if z.weekday()<5];u={f:hab[(lag if i<2 else 1)-1].isoformat() for i,f in enumerate(r.FONDOS)};J=dict(schema=110,generated=c.t.isoformat(),series={G[f]['isin']:dict(source=G[f]['fuente'],currency='EUR',ok=True,values={a:round(v,6) for a,v in S[f] if '2026-08-10'<=a<=u[f]}) for f in S});paso(json.dumps(J).encode())
        x+=dt.timedelta(1)
    a=R.ruta.read_bytes();R.emitir();R.cierres();assert a==R.ruta.read_bytes()
print(m,'preparado en',round(time.time()-t0),'s',R.ruta.stat().st_size//1024,'KB');t0=time.time();i=R.informe();print(i['verificacion'],round(time.time()-t0,1),'s');k=i['cohortes'][0];print({a:b for a,b in k.items() if a not in('casillas','cohorte')});print('por sesión, World',{z['h']:z['n'] for z in k['casillas'] if z['fondo']=='World' and z['modelo']=='precio'})
