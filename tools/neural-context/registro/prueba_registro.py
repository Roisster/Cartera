"""python -m unittest prueba_registro -v · VL inventados, reloj simulado y autoridad de sellado de prueba. Necesita numpy y openssl.
Las pruebas «chatgpt_*» repiten los casos de su auditoría de f5142bc."""
import unittest,tempfile,pathlib,datetime as dt,json,shutil,math,multiprocessing as mp,atexit,numpy as np,registro as r,modelo,evaluacion as ev,sello_prueba
from unittest import mock
U=r.UTC;T0=dt.datetime(2027,1,5,5,15,tzinfo=U);_t=tempfile.TemporaryDirectory();atexit.register(_t.cleanup);BASE=pathlib.Path(_t.name);TSA=sello_prueba.TSA(BASE/'tsa');OTRA=sello_prueba.TSA(BASE/'otra','Otra');MALUSO=sello_prueba.TSA(BASE/'web','Web','serverAuth')
FI=json.loads((r.AQUI/'fondos.json').read_text());DIA=dt.timedelta(1)
def historia(fin='2027-01-04',n=300):
    g=np.random.default_rng(1);d=[];x=r.F(fin)
    while len(d)<n:
        if r.habil(x):d.append(x.isoformat())
        x-=DIA
    return {f:[[a,round(float(b),4)] for a,b in zip(d[::-1],100*np.exp(np.cumsum(g.normal(0,.002 if f=='Global Bond' else .009,n))))] for f in r.FONDOS}
class Caso(unittest.TestCase):
    def setUp(s):
        s.tmp=pathlib.Path(tempfile.mkdtemp(dir=BASE));s.pz=s.piezas('pz',TSA.pem);s.t=T0;s.R=r.Registro(s.tmp/'reg',lambda:s.t,s.pz);s.H=historia();s.v={f:{a:b for a,b in s.H[f][-3:]} for f in r.FONDOS};s.R.iniciar(s.H,'prueba');s.R.vl(s.doc())
    def piezas(s,n,pem,**cambia):
        d=s.tmp/n;d.mkdir()
        for k in r.PIEZAS:(d/k).write_bytes((r.AQUI/k).read_bytes())
        (d/'tsa.pem').write_bytes(pem)
        for k,x in cambia.items():p=d/k.replace('__','.');p.write_text(x(p.read_text()))
        return d
    def doc(s,quita=(),gen=None,**c):
        j=dict(schema=110,generated=(gen or s.t).isoformat(),series={FI[f]['isin']:dict(source=FI[f]['fuente'],currency='EUR',ok=True,values=dict(sorted(s.v[f].items()))) for f in r.FONDOS if f not in quita})
        for k,x in c.items():j['series'][FI['World']['isin']][k]=x
        return json.dumps(j).encode()
    def dia(s,fecha,f=r.FONDOS,k=1.004,cuando=None):
        """llega el VL de esa fecha a las 05:15 UTC del día siguiente"""
        for x in f:s.v[x][fecha]=round(s.v[x][max(s.v[x])]*k,4)
        s.t=cuando or max(s.t,dt.datetime.combine(r.F(fecha)+DIA,dt.time(5,15),U));return s.R.vl(s.doc())
    def sella(s,hora=None,tsa=TSA):
        h=s.R.solicitud(s.tmp/'q.tsq');b=tsa.sella(h,hora or s.t);s.t=max(s.t,hora or s.t);return s.R.recibo(b)
    def inf(s):return s.R.informe()['cohortes'][-1]
    def ses(s):return s.inf()['sesiones']
    def em(s,f='World'):return [e['datos'] for e in s.R.lee() if e['tipo']=='emision' and e['datos']['fondo']==f]
    def no(s,patron,fn,*a):
        with s.assertRaisesRegex(r.Rechazo,patron):fn(*a)
    def rehace(s,cambia):
        """ataque: modifica y recalcula TODAS las huellas"""
        E=s.R.lee();cambia(E);p='0'*64
        for e in E:e['previa']=p;e.pop('huella');e['huella']=p=r.sha(r.canon(e))
        s.R.ruta.write_text(''.join(r.canon(e)+'\n' for e in E))
class Sello(Caso):
    def test_chatgpt_1_sin_sello_no_puntua(s):
        s.R.emitir();s.dia('2027-01-05');s.dia('2027-01-06');i=s.inf();s.assertEqual(i['sesiones'],{'sin sello externo':20});s.assertEqual((i['fechas_completas'],i['casillas']),(0,[]))
    def test_sello_a_tiempo_puntua_y_tarde_no(s):
        s.R.emitir();s.sella();s.dia('2027-01-05');s.dia('2027-01-06');s.assertEqual(s.ses(),{'evaluable':4,'pendiente':12,'sellada tarde':4})
    def test_limite_exacto(s):
        s.R.emitir();s.sella(dt.datetime(2027,1,5,22,59,58,tzinfo=U));s.dia('2027-01-05');s.dia('2027-01-06');s.assertEqual(s.ses()['evaluable'],4)
    def test_limite_pasado_por_un_segundo(s):
        s.R.emitir();s.sella(dt.datetime(2027,1,5,22,59,59,tzinfo=U));s.dia('2027-01-05');s.dia('2027-01-06');s.assertNotIn('evaluable',s.ses())
    def test_sello_posterior_no_rescata(s):
        s.R.emitir();s.dia('2027-01-05');s.dia('2027-01-06');s.sella();s.assertEqual(s.ses(),{'sellada tarde':12,'pendiente':8})
    def test_reloj_local_falso_no_sirve(s):
        s.R.emitir();s.sella(dt.datetime(2027,1,8,9,tzinfo=U));s.assertEqual(s.em()[0]['sesiones'][1]['fecha'],'2027-01-06');s.assertEqual(s.ses()['sellada tarde'],16)
    def test_sellos_no_validos(s):
        s.R.emitir();h=s.R.solicitud(s.tmp/'q');b=TSA.sella(h,s.t);s.no('firma',s.R.recibo,OTRA.sella(h,s.t));s.no('firma',s.R.recibo,MALUSO.sella(h,s.t));s.no('ningún suceso',s.R.recibo,TSA.sella('cd'*32,s.t));s.no('ilegible',s.R.recibo,b[:200]);s.no('reloj',s.R.recibo,TSA.sella(h,s.t+dt.timedelta(hours=1)))
        i=b.index(b'20270105');s.no('firma|ilegible',s.R.recibo,b[:i]+b'20270104'+b[i+8:]);s.assertIsNotNone(s.R.recibo(b));s.assertIsNone(s.R.recibo(b))
    def test_sin_autoridad_solo_simulacion(s):
        R=r.Registro(s.tmp/'r2',lambda:s.t,s.piezas('p2',b''));R.iniciar(s.H,'x');R.vl(s.doc());R.emitir();s.no('solo simulación',R.recibo,TSA.sella(R.solicitud(s.tmp/'q'),s.t))
    def test_rehacer_la_cadena_invalida_el_sello(s):
        s.R.emitir();s.sella();h=s.R.lee()[-1]['huella'];t=s.R.ruta.read_text()
        def hora(E):
            for e in E:e['ts']=e['ts'].replace('05:15','05:14')
        s.rehace(hora);s.no('sello alterado',s.R.verificar);s.no('fuera',s.R.verificar,h);s.R.ruta.write_text(t);s.R.verificar(h)
class SelloReal(unittest.TestCase):
    def test_freetsa(s):
        """sello emitido de verdad por freetsa.org el 30/12/2026; se comprueba sin conexión"""
        d=r.AQUI/'sello_real';x=r.lee_sello((d/'ejemplo.tsr').read_bytes(),(d/'freetsa.pem').read_bytes());s.assertEqual((x['hora'],x['huella'][:12]),('2026-12-30T04:10:51Z','2122b994cbdd'))
        with s.assertRaisesRegex(r.Rechazo,'firma'):r.lee_sello((d/'ejemplo.tsr').read_bytes(),TSA.pem)
class VL(Caso):
    def m(s,isin=FI['World']['isin'],div='EUR',fecha='2027-01-05',vl=None,f='World'):return s.R.manual(f,isin,div,fecha,vl or str(s.v['World']['2027-01-04']),'ficha')
    def test_chatgpt_2_antes_del_cierre(s):
        s.no('no había cerrado',s.m);s.t=dt.datetime(2027,1,5,20,59,59,tzinfo=U);s.no('no había cerrado',s.m);s.t+=dt.timedelta(seconds=1);s.assertIsNotNone(s.m())
        s.assertEqual(r.cierre('2027-07-06').hour,20)     # horario de verano
    def test_chatgpt_2_isin_y_divisa(s):
        s.t+=DIA;s.no('ISIN',s.m,'IE000QAZP7L2');s.no('divisa',s.m,FI['World']['isin'],'USD');s.no('desconocido',s.m,FI['World']['isin'],'EUR','2027-01-05',None,'Oro')
    def test_documento_no_valido(s):
        s.t+=DIA;s.no('divisa',s.R.vl,s.doc(currency='USD'));s.no('fuente',s.R.vl,s.doc(source='https://otra.example'));s.no('tipo',s.R.vl,b'{}');s.no('ilegible',s.R.vl,b'x');s.no('futura',s.R.vl,s.doc(gen=s.t+DIA));s.v['World']['2027-01-05']=101.;s.no('cerrado',s.R.vl,s.doc(gen=T0))
        s.assertIsNone(s.R.vl(s.doc(ok=False)))
    def test_valores_no_validos(s):
        s.t+=DIA
        for x in('0','-1','nan','1e3',' 5','999999'):s.no('no válido|25 %',s.m,FI['World']['isin'],'EUR','2027-01-05',x)
        s.t+=7*DIA;s.no('fecha',s.m,FI['World']['isin'],'EUR','2027-01-09')
    def test_a_mano_no_puntua_hasta_que_lo_confirme_el_documento(s):
        s.R.emitir();s.sella();s.dia('2027-01-05');x=s.v['World']['2027-01-05'];s.t+=DIA;s.m(fecha='2027-01-06',vl=str(x));s.assertNotIn('evaluable',s.ses());s.v['World']['2027-01-06']=x;s.R.vl(s.doc());s.assertEqual(s.ses()['evaluable'],1)
    def test_la_primera_observacion_oficial_es_la_que_cuenta(s):
        s.R.emitir();s.sella();s.dia('2027-01-05');s.dia('2027-01-06');a=s.inf()['casillas'];s.v['World']['2027-01-06']*=1.01;s.v['World']['2027-01-06']=round(s.v['World']['2027-01-06'],4);e=s.R.vl(s.doc());s.assertEqual(len(e['datos']['revisa']),1);s.assertEqual(s.R.vl(s.doc()),None);s.assertEqual(a,s.inf()['casillas']);s.assertEqual(s.R.estado().ventana('World')['vl'][-1],s.v['World']['2027-01-06'])
    def test_revisar_la_entrada_no_toca_la_emision(s):
        s.R.emitir();a=s.em();s.v['World']['2027-01-04']=round(s.v['World']['2027-01-04']*1.01,4);s.R.vl(s.doc());s.assertEqual(s.R.emitir()['World'],'ya emitida');s.assertEqual(a,s.em());s.R.verificar()
class Emision(Caso):
    def test_repetir_no_cambia_nada(s):
        s.assertEqual(set(s.R.emitir().values()),{'emitida'});a=s.R.ruta.read_bytes();s.t+=dt.timedelta(hours=1);s.assertEqual(set(s.R.emitir().values()),{'ya emitida'});s.assertIsNone(s.R.vl(s.doc()));s.assertEqual(a,s.R.ruta.read_bytes())
    def test_fechas_objetivo(s):
        s.assertEqual(modelo.objetivos('2026-12-29'),['2026-12-30','2026-12-31','2027-01-04','2027-01-05','2027-01-06']);s.assertEqual(modelo.objetivos('2027-03-25')[0],'2027-03-29');s.assertEqual(modelo.objetivos('2027-03-25',{'2027-03-29'})[0],'2027-03-30')
    def test_calendario_oficial_por_fondo(s):
        def c(t):j=json.loads(t);j['World']['calendario']=dict(fuente='prueba',cerrados=['2027-01-06']);return json.dumps(j)
        R=r.Registro(s.tmp/'r2',lambda:s.t,s.piezas('p2',TSA.pem,fondos__json=c));R.iniciar(s.H,'x');R.emitir();E={e['datos']['fondo']:[z['fecha'] for z in e['datos']['sesiones']] for e in R.lee() if e['tipo']=='emision'};s.assertEqual(E['World'][1],'2027-01-07');s.assertEqual(E['Small-Cap'][1],'2027-01-06');R.verificar()
    def test_vl_atrasado(s):s.t=dt.datetime(2027,1,8,23,tzinfo=U);s.assertEqual(set(s.R.emitir().values()),{'VL atrasado: no se emite'})
    def test_chatgpt_cuantiles_invertidos(s):
        g=modelo.predice;b=s.R.ruta.read_bytes();q0,p0=g(json.loads((s.pz/'modelos.json').read_text()),s.R.estado().ventana('World')['vl'],0)
        def mal(fn):
            q=json.loads(json.dumps(q0));fn(q);return lambda *a:(q,p0)
        def inv(q):q['precio'][2]=q['precio'][2][::-1]
        def falta(q):q['precio'].pop()
        def ancho(q):q['ewma'][0].append(.1)
        def nan(q):q['garch'][1][0]=math.nan
        def menos(q):q.pop('tipica')
        for f in(inv,falta,ancho,nan,menos):
            with mock.patch.object(modelo,'predice',mal(f)):s.no('desordenados|5×3|finito|previstos',s.R.emitir)
        s.assertEqual(b,s.R.ruta.read_bytes())
    def test_origenes_saltados(s):
        s.R.emitir();s.dia('2027-01-05');s.dia('2027-01-06');s.R.emitir();s.assertEqual(s.em()[-1]['saltados'],['2027-01-05']);s.assertEqual(s.em()[-1]['D'],'2027-01-06')
    def test_hueco_de_entrada(s):
        s.R.emitir();s.dia('2027-01-05',f=r.FONDOS[1:]);s.dia('2027-01-06');s.R.emitir();s.sella();s.assertEqual(s.em()[-1]['faltan'],['2027-01-05'])
        for d in('07','08','11'):s.dia('2027-01-'+d)
        x=s.ses();s.assertIn('pendiente: hueco sin aclarar',x);n=x['evaluable'];s.R.cierres();s.assertGreater(s.ses()['evaluable'],n)
    def test_grupo_completo_o_nada(s):
        b=s.R.ruta.read_bytes();g=modelo.fila;n=[0]
        def f(*a):
            n[0]+=1
            if n[0]==3:raise RuntimeError('corte')
            return g(*a)
        with mock.patch.object(modelo,'fila',f),s.assertRaises(RuntimeError):s.R.emitir()
        s.assertEqual(b,s.R.ruta.read_bytes())
    def test_varios_procesos(s):
        p=[mp.get_context('fork').Process(target=s.R.emitir) for _ in range(6)];[x.start() for x in p];[x.join() for x in p];s.assertEqual(s.R.verificar()['emisiones'],4)
    def test_reloj_atrasado(s):s.t-=dt.timedelta(minutes=1);s.no('reloj',s.R.emitir)
class Cierres(Caso):
    def test_chatgpt_cancelacion_tardia(s):
        s.R.emitir();s.sella();s.dia('2027-01-05')
        for d in('06','07'):s.dia('2027-01-'+d,f=r.FONDOS[1:])
        s.dia('2027-01-08');s.assertEqual(s.R.cierres(),[])        # aún puede llegar: faltan 3 sesiones posteriores
        for d in('11','12'):s.dia('2027-01-'+d)
        s.assertEqual(s.R.cierres(),[['World','2027-01-06'],['World','2027-01-07']]);s.assertEqual(s.R.cierres(),[]);s.assertEqual(s.ses()['anulada: día sin VL'],4);f=[z['fecha'] for z in s.em()[0]['sesiones']]
        s.v['World']['2027-01-06']=s.v['World']['2027-01-05'];s.no('reabrir',s.R.vl,s.doc());s.no('motivo',s.R.reabrir,'World','2027-01-06','');s.R.reabrir('World','2027-01-06','llegó tarde');s.no('no consta',s.R.reabrir,'World','2027-01-06','x');s.R.vl(s.doc())
        i=s.inf();s.assertEqual(i['reaperturas'],1);s.assertEqual(i['sesiones']['anulada: día sin VL'],3);s.assertEqual(f,[z['fecha'] for z in s.em()[0]['sesiones']])
class Integridad(Caso):
    def test_manipular_el_archivo(s):
        s.R.emitir();t=s.R.ruta.read_text();L=t.splitlines()
        for m in(t.replace('"h":2','"h":3',1),t[:-20],'\n'.join(L[:2]+L[3:])+'\n',t.replace('"n":1,','"n": 1,',1)):s.R.ruta.write_text(m);s.no('huella|truncado|rota|formato|ilegible',s.R.verificar)
        s.R.ruta.write_text(t);s.R.verificar()
    def test_rehacer_huellas_no_basta(s):
        s.R.emitir();t=s.R.ruta.read_text();e=lambda E:next(x for x in E if x['tipo']=='emision')['datos']
        def q(E):e(E)['q']['precio'][2][1]+=1e-5
        def corta(E):e(E)['q']['precio'].pop()
        def p(E):e(E)['p']['precio'][0]=.9
        def fecha(E):e(E)['sesiones'][1]['fecha']='2027-01-07'
        def lim(E):e(E)['sesiones'][1]['limite']='2027-02-01T00:00:00Z'
        def base(E):e(E)['base']*=1.01
        def vl(E):E[1]['datos']['obs'][0]['vl']='99.0'
        for c in(q,corta,p,fecha,lim,base,vl):s.rehace(c);s.no('.',s.R.verificar);s.R.ruta.write_text(t)
        s.R.verificar()
    def test_archivos_perdidos_o_alterados(s):
        s.R.emitir()
        for p in list((s.R.art/'documentos').iterdir())+[s.R.art/'piezas'/s.R.actual()['modelos.json']]:b=p.read_bytes();p.write_bytes(b+b' ');s.no('alterado',s.R.verificar);p.unlink();s.no('falta',s.R.verificar);p.write_bytes(b)
        s.R.verificar()
    def test_chatgpt_4_versiones_archivadas_y_cohortes(s):
        s.R.emitir();s.sella();s.dia('2027-01-05');p=s.pz/'modelos.json';j=json.loads(p.read_text());j['tipica']=[[[a*1.1,b,c*1.1] for a,b,c in f] for f in j['tipica']];p.write_text(json.dumps(j));s.no('versión',s.R.emitir);s.no('versión',s.R.vl,s.doc());s.no('motivo',s.R.version,'');s.assertIsNotNone(s.R.version('prueba'));s.assertIsNone(s.R.version('prueba'));s.R.emitir();s.sella();s.dia('2027-01-06');v=s.R.verificar();s.assertEqual((v['emisiones'],v['rehechas']),(8,8))
        c=s.R.informe()['cohortes'];s.assertEqual([x['emisiones'] for x in c],[4,4]);s.assertEqual([x['sesiones'].get('evaluable',0) for x in c],[4,0]);s.assertNotEqual(c[0]['cohorte'],c[1]['cohorte'])
        def q(E):next(x for x in E if x['tipo']=='emision')['datos']['q']['tipica'][0][0]*=1.1
        t=s.R.ruta.read_text();s.rehace(q);s.no('alterad',s.R.verificar);s.R.ruta.write_text(t)      # también se rehace la versión antigua
    def test_no_ve_nada_posterior(s):
        s.R.emitir();a=s.em();[(s.dia('2027-01-'+d,k=1.03),s.R.emitir()) for d in('05','06','07')];s.assertEqual(a[0],s.em()[0]);s.assertEqual(s.R.verificar()['rehechas'],16)
class Decision(Caso):
    def test_chatgpt_3_solo_fechas_completas(s):
        s.R.emitir();s.sella()
        for d in('05','06','07','08'):s.dia('2027-01-'+d)
        s.assertEqual(s.inf()['fechas'],{'pendiente':1});s.dia('2027-01-11',f=['World']);s.assertEqual(s.inf()['fechas_completas'],0);s.R.emitir();s.sella();s.assertEqual(s.inf()['fechas'],{'pendiente':2})
        for f in r.FONDOS[1:]:s.v[f]['2027-01-11']=s.v[f]['2027-01-08']
        s.R.vl(s.doc());i=s.inf();s.assertEqual((i['fechas_completas'],i['faltan_para_la_mirada']),(1,249));s.assertEqual({(c['h'],c['n']) for c in i['casillas']},{(h,1) for h in(2,3,4,5)});s.assertIsNone(s.R.decidir())
    def test_faltan_fondos(s):
        s.R.emitir();s.sella();s.dia('2027-01-05',f=['World']);s.R.emitir();s.sella();s.assertEqual(s.inf()['fechas'],{'pendiente':1,'sin los cuatro fondos':1})
    def sim(s,n,g,pend=None,sem=0):
        """fechas ya evaluadas con ventaja g del modelo de precio"""
        z=np.random.default_rng(sem);o={}
        for i in range(n):
            d=(r.F('2027-01-05')+i*DIA).isoformat();b=z.normal(0,.01,4);m=lambda k,y:dict(pinball=.3+(0 if k!='precio' else -g+y),cobertura=float(z.random()<.8))
            o[d]=('pendiente' if i==pend else 'completa',{f:[(h,'evaluable',{k:m(k,y) for k in r.modelo.MODELOS}) for h in(2,3)] for f,y in zip(r.FONDOS,b)})
        return o
    def dec(s,o,ya=()):
        S=r.Estado();S.dec=list(ya)
        with mock.patch.object(ev,'fechas',lambda *a:(o,[])):return ev.decide(S,'c')
    def test_miradas(s):
        s.assertIsNone(s.dec(s.sim(249,.01)));a=s.dec(s.sim(250,.01));s.assertEqual((a['resultado'],a['mirada'],len(a['fechas'])),('seguir',250,250));s.assertEqual(s.dec(s.sim(300,.01)),a)      # mirar más tarde da lo mismo
        s.assertIsNone(s.dec(s.sim(600,.01),[a]));b=s.dec(s.sim(250,0.));s.assertEqual(b['resultado'],'continúa');s.assertIsNone(s.dec(s.sim(499,0.),[b]));c=s.dec(s.sim(500,0.),[b]);s.assertEqual((c['resultado'],c['mirada'],c['alfa']),('retirar',500,.04));s.assertEqual(s.dec(s.sim(250,-.01))['resultado'],'retirar');s.assertIsNone(s.dec(s.sim(260,.01,pend=100)));s.assertIsNotNone(s.dec(s.sim(260,.01,pend=255)))
if __name__=='__main__':unittest.main()
