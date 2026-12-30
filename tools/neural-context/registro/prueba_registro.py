"""python -m unittest prueba_registro -v · VL inventados, reloj simulado y autoridad de sellado de prueba. Necesita numpy y openssl.
Las pruebas «chatgpt_*» repiten los casos de su auditoría de f5142bc; las «chatgpt2_*», los de da4638a."""
import unittest,tempfile,pathlib,datetime as dt,json,shutil,math,multiprocessing as mp,atexit,numpy as np,registro as r,modelo,evaluacion as ev,sello_prueba
from unittest import mock
U=r.UTC;T0=dt.datetime(2027,1,5,5,15,tzinfo=U);_t=tempfile.TemporaryDirectory();atexit.register(_t.cleanup);BASE=pathlib.Path(_t.name);TSA=sello_prueba.TSA(BASE/'tsa');OTRA=sello_prueba.TSA(BASE/'otra','Otra');REC=sello_prueba.Recolector(BASE/'rec',TSA);MALUSO=sello_prueba.TSA(BASE/'web','Web','serverAuth')
FI=json.loads((r.AQUI/'fondos.json').read_text());POL=dict(modo='PRODUCCION',politicas_sello=['1.2.3.4.1'],exige_crl=True,max_min_recogida=15);CAL=lambda t:json.dumps({f:dict(x,calendario=dict(fuente='inventado',cerrados=[],hasta='2030-12-31')) for f,x in json.loads(t).items()});DIA=dt.timedelta(1)
def historia(fin='2027-01-04',n=300):
    g=np.random.default_rng(1);d=[];x=r.F(fin)
    while len(d)<n:
        if r.habil(x):d.append(x.isoformat())
        x-=DIA
    return {f:[[a,round(float(b),4)] for a,b in zip(d[::-1],100*np.exp(np.cumsum(g.normal(0,.002 if f=='Global Bond' else .009,n))))] for f in r.FONDOS}
class Caso(unittest.TestCase):
    def setUp(s):
        s.tmp=pathlib.Path(tempfile.mkdtemp(dir=BASE));s.pz=s.piezas('pz',TSA.pem);s.t=T0-dt.timedelta(minutes=1);s.R=r.Registro(s.tmp/'reg',lambda:s.t,s.pz);s.H=historia();s.v={f:{a:b for a,b in s.H[f][-3:]} for f in r.FONDOS};s.R.iniciar(s.H,'prueba');s.aprueba();s.R.vl(s.doc())
    def aprueba(s,R=None,sella=True):
        """el titular de la prueba aprueba la versión vigente, guarda la huella fuera del registro y se sella; un minuto después se puede recoger"""
        R=R or s.R;b=json.dumps(R.plantilla()).encode();R.aprobar(b);R.aprobadas.add(r.sha(b))
        if sella:t=OTRA if (s.pz/'tsa.pem').read_bytes()==OTRA.pem else TSA;R.recibo(t.sella(R.solicitud(s.tmp/'q'),s.t),t.crl);s.t+=dt.timedelta(minutes=1)
        return b
    def simula(s,n='sim',pem=TSA.pem,**c):
        """otro registro igual, pero de simulación"""
        R=r.Registro(s.tmp/('reg'+n),lambda:s.t,s.piezas(n,pem,politica__json=lambda t:json.dumps(dict(POL,modo='SIMULACION')),**c));R.iniciar(s.H,'x');return R
    def piezas(s,n,pem,**cambia):
        d=s.tmp/n;d.mkdir()
        for k in r.PIEZAS:(d/k).write_bytes((r.AQUI/k).read_bytes())
        (d/'tsa.pem').write_bytes(pem);(d/'recolector.pem').write_bytes(REC.pub);(d/'politica.json').write_text(json.dumps(POL));(d/'fondos.json').write_text(CAL((d/'fondos.json').read_text()))
        for k,x in cambia.items():p=d/k.replace('__','.');p.write_text(x(p.read_text()))
        return d
    def doc(s,quita=(),gen=None,**c):
        """recogida firmada con los VL inventados de s.v"""
        return REC.recoge(FI,{f:v for f,v in s.v.items() if f not in quita},gen or s.t,**c)
    def dia(s,fecha,f=r.FONDOS,k=1.004,cuando=None):
        """llega el VL de esa fecha a las 05:15 UTC del día siguiente"""
        for x in f:s.v[x][fecha]=round(s.v[x][max(s.v[x])]*k,4)
        s.t=cuando or max(s.t,dt.datetime.combine(r.F(fecha)+DIA,dt.time(5,15),U));return s.R.vl(s.doc())
    def sella(s,hora=None,tsa=TSA):
        h=s.R.solicitud(s.tmp/'q.tsq');b=tsa.sella(h,hora or s.t);s.t=max(s.t,hora or s.t);return s.R.recibo(b,tsa.crl)
    def cinco(s):[s.dia('2027-01-'+d) for d in('05','06','07','08','11')]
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
        s.R.emitir();h=s.R.solicitud(s.tmp/'q');b=TSA.sella(h,s.t);z=TSA.crl;s.no('firma',s.R.recibo,OTRA.sella(h,s.t),OTRA.crl);s.no('firma',s.R.recibo,MALUSO.sella(h,s.t),MALUSO.crl);s.no('ningún suceso',s.R.recibo,TSA.sella('cd'*32,s.t),z);s.no('ilegible',s.R.recibo,b[:200],z);s.no('reloj',s.R.recibo,TSA.sella(h,s.t+dt.timedelta(hours=1)),z)
        i=b.index(b'20270105');s.no('firma|ilegible',s.R.recibo,b[:i]+b'20270104'+b[i+8:],z);s.assertIsNotNone(s.R.recibo(b,z));s.assertIsNone(s.R.recibo(b,z))
    def test_lista_de_revocacion(s):
        """sin lista, con la de otra autoridad o con el certificado revocado, el sello no vale"""
        s.R.emitir();x=sello_prueba.TSA(s.tmp/'rev','Revocada');R=s.simula('r',x.pem);R.emitir();b=x.sella(R.solicitud(s.tmp/'q'),s.t);s.no('falta la lista',R.recibo,b);s.no('firma',R.recibo,b,TSA.crl);s.no('lista de revocación ilegible',R.recibo,b,b'x');s.no('revocado',R.recibo,b,x.lista(revoca=True));s.assertIsNotNone(R.recibo(b,x.crl));R.verificar()
    def test_politica_de_sellado(s):
        R=s.simula('p');s.assertIn('1.2.3.4.1',R.plantilla()['politicas_sello']);p=s.tmp/'p'/'politica.json';p.write_text(json.dumps(dict(POL,politicas_sello=['1.9.9'])));R.version('otra política');R.emitir();h=R.solicitud(s.tmp/'q');e=R.recibo(TSA.sella(h,s.t),TSA.crl);s.assertEqual(e['datos']['cohortes'],[R.estado().cohortes[0]['id']])      # la vigente no lo admite
    def test_sin_autoridad_solo_simulacion(s):
        R=s.simula('sin',b'');R.emitir();s.no('solo simulación',R.recibo,TSA.sella(R.solicitud(s.tmp/'q'),s.t),TSA.crl);s.no('solo simulación',R.vl,s.doc())
    def test_rehacer_la_cadena_invalida_el_sello(s):
        s.R.emitir();s.sella();h=s.R.lee()[-1]['huella'];t=s.R.ruta.read_text()
        def hora(E):
            for e in E[-2:]:e['ts']=e['ts'].replace('05:15','05:16')
        s.rehace(hora);s.no('sello alterado',s.R.verificar);s.no('fuera',s.R.verificar,h);s.R.ruta.write_text(t);s.R.verificar(h)
class SelloReal(unittest.TestCase):
    def test_freetsa(s):
        """sello emitido de verdad por freetsa.org el 30/12/2026; se comprueba sin conexión"""
        d=r.AQUI/'sello_real';x=r.lee_sello((d/'ejemplo.tsr').read_bytes(),(d/'freetsa.pem').read_bytes());s.assertEqual((x['hora'],x['huella'][:12]),('2026-12-30T04:10:51Z','2122b994cbdd'))
        y=r.lee_sello((d/'ejemplo.tsr').read_bytes(),(d/'freetsa.pem').read_bytes(),(d/'freetsa.crl').read_bytes());s.assertEqual(x,y)
        for p,z in((TSA.pem,None),((d/'freetsa.pem').read_bytes(),TSA.crl)):
            with s.assertRaisesRegex(r.Rechazo,'firma'):r.lee_sello((d/'ejemplo.tsr').read_bytes(),p,z)
class VL(Caso):
    def m(s,isin=FI['World']['isin'],div='EUR',fecha='2027-01-05',vl=None,f='World'):return s.R.manual(f,isin,div,fecha,vl or str(s.v['World']['2027-01-04']),'ficha')
    def test_chatgpt_2_antes_del_cierre(s):
        s.no('no había cerrado',s.m);s.t=dt.datetime(2027,1,5,20,59,59,tzinfo=U);s.no('no había cerrado',s.m);s.t+=dt.timedelta(seconds=1);s.assertIsNotNone(s.m())
        s.assertEqual(r.cierre('2027-07-06').hour,20)     # horario de verano
    def test_chatgpt_2_isin_y_divisa(s):
        s.t+=DIA;s.no('ISIN',s.m,'IE000QAZP7L2');s.no('divisa',s.m,FI['World']['isin'],'USD');s.no('desconocido',s.m,FI['World']['isin'],'EUR','2027-01-05',None,'Oro')
    def test_recogida_no_valida(s):
        s.t+=DIA;W=FI['World'];x=lambda a,b:(lambda u,t:t.replace(a.encode(),b.encode()) if u==W['fuente'] else t);n=lambda **c:s.R.vl(s.doc(**c));s.v['World']['2027-01-05']=round(s.v['World']['2027-01-04']*1.01,4)
        h=dt.timedelta(hours=1)
        for m,k in(('no había cerrado',dict(gen=T0+dt.timedelta(minutes=1))),('futura',dict(gen=s.t+DIA)),('no cuadra',dict(sello=s.t-h)),('no cuadra',dict(gen=s.t-h,sello=s.t))):s.no(m,s.R.vl,s.doc(**k))
        for a,b in((W['isin'],FI['Emergentes']['isin']),('= "EUR"','= "USD"'),('navData','otra'),('{x:Date.UTC(2027','{x: Date.UTC(2027')):s.assertIsNone(n(cambia=x(a,b)))      # la ficha dudosa no aporta VL; los otros fondos no traen nada nuevo
        s.assertIsNone(n(quita=['World']));e=n(cambia=lambda u,t:t);s.assertEqual([o['fondo'] for o in e['datos']['obs']],['World']);s.no('anterior a la última',s.R.vl,s.doc(gen=s.t-dt.timedelta(minutes=5)))
    def test_recogida_manipulada(s):
        s.t+=DIA;s.v['World']['2027-01-05']=101.
        for k in('recogida.json','firma.bin','sello.tsr'):d=s.doc();b=(d/k).read_bytes();(d/k).write_bytes(b.replace(b'2027',b'2028') if k=='recogida.json' else b[:-1]+bytes([b[-1]^1]));s.no('firma|ilegible',s.R.vl,d);(d/k).unlink();s.no('no es una recogida',s.R.vl,d)
        d=s.doc();h=json.loads((d/'recogida.json').read_text())['respuestas'][0]['sha256'];(d/h).write_bytes((d/h).read_bytes().replace(b'101.0',b'102.0'));s.no('alterada',s.R.vl,d)
        o=sello_prueba.Recolector(s.tmp/'o',TSA);s.no('firma del recolector',s.R.vl,s.doc(clave=o.k));p=json.loads((s.doc()/'recogida.json').read_text())['programa'];s.assertEqual(p,s.R.actual()['recolector.py'])
    def test_chatgpt2_2_json_escrito_a_mano_no_entra(s):
        """el documento que aceptaba da4638a: fuente correcta y fecha, pero nadie prueba de dónde salió"""
        s.t+=DIA;p=s.tmp/'precios.json';p.write_text(json.dumps(dict(schema=110,generated=s.t.isoformat(),series={FI[f]['isin']:dict(source=FI[f]['fuente'],currency='EUR',ok=True,values=s.v[f]) for f in r.FONDOS})));s.no('no es una recogida',s.R.vl,p);d=s.tmp/'c';d.mkdir();(d/'recogida.json').write_bytes(p.read_bytes());s.no('no es una recogida',s.R.vl,d)
    def test_chatgpt2_4b_vl_a_mano_en_la_ventana(s):
        """un VL a mano que alimenta la emisión la deja fuera, aunque no sea el de partida y aunque luego se confirme"""
        w=s.v['World'];s.no('congelada',s.R.manual,'World',FI['World']['isin'],'EUR','2026-12-29',str(round(w['2026-12-31']*1.1,4)),'nota');b=w['2027-01-04'];s.t+=DIA;s.R.manual('World',FI['World']['isin'],'EUR','2027-01-05',str(round(b*1.1,4)),'nota')
        for f in r.FONDOS[1:]:s.v[f]['2027-01-05']=s.v[f]['2027-01-04']
        w['2027-01-06']=round(b*1.01,4);s.t+=DIA
        for f in r.FONDOS[1:]:s.v[f]['2027-01-06']=s.v[f]['2027-01-04']
        s.R.vl(s.doc());s.R.emitir();s.sella();s.assertEqual(s.em()[0]['sin_origen'],['2027-01-05']);w['2027-01-05']=round(b*1.1,4)
        for d in('07','08','11','12','13'):s.dia('2027-01-'+d,k=1.)
        i=s.inf();s.assertEqual(i['sesiones']['entrada sin origen comprobado'],4);s.assertEqual((i['fechas'],i['fechas_completas']),({'sesiones insuficientes':1},0))
        def tapa(E):next(e for e in E if e['tipo']=='emision' and e['datos']['fondo']=='World')['datos']['sin_origen']=[]
        s.rehace(tapa);s.no('entrada no coincide|sello alterado',s.R.verificar)
    def test_valores_no_validos(s):
        s.t+=DIA
        for x in('0','-1','nan','1e3',' 5','999999'):s.no('no válido|25 %',s.m,FI['World']['isin'],'EUR','2027-01-05',x)
        s.t+=7*DIA;s.no('fecha',s.m,FI['World']['isin'],'EUR','2027-01-09')
    def test_a_mano_no_puntua_hasta_que_lo_confirme_el_documento(s):
        s.R.emitir();s.sella();s.dia('2027-01-05');x=s.v['World']['2027-01-05'];s.t+=DIA;s.m(fecha='2027-01-06',vl=str(x));s.assertNotIn('evaluable',s.ses());s.R.emitir();s.assertEqual(s.em()[-1]['sin_origen'],['2027-01-06']);s.v['World']['2027-01-06']=x;s.R.vl(s.doc());s.assertEqual(s.ses()['evaluable'],1)
    def test_la_primera_observacion_oficial_es_la_que_cuenta(s):
        s.R.emitir();s.sella();s.dia('2027-01-05');s.dia('2027-01-06');a=s.inf()['casillas'];s.v['World']['2027-01-06']*=1.01;s.v['World']['2027-01-06']=round(s.v['World']['2027-01-06'],4);s.t+=dt.timedelta(minutes=1);e=s.R.vl(s.doc());s.assertEqual(len(e['datos']['revisa']),1);s.assertEqual(s.R.vl(s.doc()),None);s.assertEqual(a,s.inf()['casillas']);s.assertEqual((E0:=s.R.estado()).ventana('World',E0.cohortes[-1]['id'])['vl'][-1],s.v['World']['2027-01-06'])
    def test_revisar_la_entrada_no_toca_la_emision(s):
        s.R.emitir();a=s.em();s.v['World']['2027-01-04']=round(s.v['World']['2027-01-04']*1.01,4);s.t+=dt.timedelta(minutes=1);s.R.vl(s.doc());s.assertEqual(s.R.emitir()['World'],'ya emitida');s.assertEqual(a,s.em());s.R.verificar()
class Emision(Caso):
    def test_repetir_no_cambia_nada(s):
        s.assertEqual(set(s.R.emitir().values()),{'emitida'});a=s.R.ruta.read_bytes();s.t+=dt.timedelta(hours=1);s.assertEqual(set(s.R.emitir().values()),{'ya emitida'});s.assertIsNone(s.R.vl(s.doc()));s.assertEqual(a,s.R.ruta.read_bytes())
    def test_fechas_objetivo(s):
        s.assertEqual(modelo.objetivos('2026-12-29'),['2026-12-30','2026-12-31','2027-01-04','2027-01-05','2027-01-06']);s.assertEqual(modelo.objetivos('2027-03-25')[0],'2027-03-29');s.assertEqual(modelo.objetivos('2027-03-25',{'2027-03-29'})[0],'2027-03-30')
    def test_calendario_oficial_por_fondo(s):
        def c(t):j=json.loads(t);j['World']['calendario']=dict(fuente='prueba',cerrados=['2027-01-06'],hasta='2030-12-31');return json.dumps(j)
        R=s.simula('cal',fondos__json=c);R.emitir();E={e['datos']['fondo']:[z['fecha'] for z in e['datos']['sesiones']] for e in R.lee() if e['tipo']=='emision'};s.assertEqual(E['World'][1],'2027-01-07');s.assertEqual(E['Small-Cap'][1],'2027-01-06');R.verificar()
    def test_vl_atrasado(s):s.t=dt.datetime(2027,1,8,23,tzinfo=U);s.assertEqual(set(s.R.emitir().values()),{'VL atrasado: no se emite'})
    def test_chatgpt_cuantiles_invertidos(s):
        g=modelo.predice;b=s.R.ruta.read_bytes();q0,p0=g(json.loads((s.pz/'modelos.json').read_text()),(E0:=s.R.estado()).ventana('World',E0.cohortes[-1]['id'])['vl'],0)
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
        s.v['World']['2027-01-06']=s.v['World']['2027-01-05'];s.t+=dt.timedelta(minutes=1);s.no('reabrir',s.R.vl,s.doc());s.no('motivo',s.R.reabrir,'World','2027-01-06','');s.R.reabrir('World','2027-01-06','llegó tarde');s.no('no consta',s.R.reabrir,'World','2027-01-06','x');s.R.vl(s.doc())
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
        def vl(E):next(x for x in E if x['tipo']=='vl')['datos']['obs'][0]['vl']='99.0'
        def hora(E):next(x for x in E if x['tipo']=='vl')['datos']['recogida']['hora']='2027-01-05T05:14:00Z'
        for c in(q,corta,p,fecha,lim,base,vl,hora):s.rehace(c);s.no('.',s.R.verificar);s.R.ruta.write_text(t)
        s.R.verificar()
    def test_archivos_perdidos_o_alterados(s):
        s.R.emitir()
        for p in list((s.R.art/'documentos').iterdir())+[s.R.art/'piezas'/s.R.actual()['modelos.json']]:b=p.read_bytes();p.write_bytes(b+b' ');s.no('alterado',s.R.verificar);p.unlink();s.no('falta',s.R.verificar);p.write_bytes(b)
        s.R.verificar()
    def test_chatgpt_4_versiones_archivadas_y_cohortes(s):
        s.R.emitir();s.sella();s.dia('2027-01-05');p=s.pz/'modelos.json';j=json.loads(p.read_text());j['tipica']=[[[a*1.1,b,c*1.1] for a,b,c in f] for f in j['tipica']];p.write_text(json.dumps(j));s.no('versión',s.R.emitir);s.no('versión',s.R.vl,s.doc());s.no('motivo',s.R.version,'');s.assertIsNotNone(s.R.version('prueba'));s.assertIsNone(s.R.version('prueba'));s.aprueba();s.R.emitir();s.sella();s.dia('2027-01-06');v=s.R.verificar();s.assertEqual((v['emisiones'],v['rehechas']),(8,8))
        c=s.R.informe()['cohortes'];s.assertEqual([x['emisiones'] for x in c],[4,4]);s.assertEqual([x['sesiones'].get('evaluable',0) for x in c],[4,0]);s.assertNotEqual(c[0]['cohorte'],c[1]['cohorte'])
        def q(E):next(x for x in E if x['tipo']=='emision')['datos']['q']['tipica'][0][0]*=1.1
        t=s.R.ruta.read_text();s.rehace(q);s.no('alterad',s.R.verificar);s.R.ruta.write_text(t)      # también se rehace la versión antigua
    def test_no_ve_nada_posterior(s):
        s.R.emitir();a=s.em();[(s.dia('2027-01-'+d,k=1.03),s.R.emitir()) for d in('05','06','07')];s.assertEqual(a[0],s.em()[0]);s.assertEqual(s.R.verificar()['rehechas'],16)
    def test_chatgpt2_3_volver_a_la_version_anterior(s):
        """A → B → A: cada cambio abre su propia cuenta aunque las piezas sean idénticas"""
        A=(s.pz/'modelos.json').read_bytes();s.R.emitir();s.sella();s.cinco();(s.pz/'modelos.json').write_bytes(A+b' ');s.R.version('B');(s.pz/'modelos.json').write_bytes(A);s.R.version('otra vez A');s.aprueba();s.R.emitir();s.sella();[s.dia('2027-01-'+d) for d in('12','13','14','15','18')]
        c=s.R.informe()['cohortes'];s.assertEqual([x['emisiones'] for x in c],[4,0,4]);s.assertEqual([x['fechas_completas'] for x in c],[1,0,1]);s.assertEqual(len({x['cohorte'] for x in c}),3);s.assertEqual(c[0]['artefactos'],c[2]['artefactos'])
    def test_chatgpt2_4a_sello_de_otra_autoridad(s):
        """emitir en A sin sello y sellar en B con la autoridad de B no hace puntuar a A; con la de A, sí"""
        s.R.emitir();(s.pz/'tsa.pem').write_bytes(OTRA.pem);s.R.version('otra autoridad');h=s.R.solicitud(s.tmp/'q');s.R.recibo(OTRA.sella(h,s.t),OTRA.crl);s.assertEqual(s.R.informe()['cohortes'][0]['sesiones'],{'sin sello externo':20});s.R.recibo(TSA.sella(h,s.t),TSA.crl);s.assertEqual(s.R.informe()['cohortes'][0]['sesiones'],{'pendiente':16,'sellada tarde':4})
        def amplia(E):x=next(e for e in E if e['tipo']=='recibo')['datos'];x['cohortes']=[E[0]['huella']]+x['cohortes']
        s.rehace(amplia);s.no('sello alterado',s.R.verificar)
    def test_chatgpt3_version_no_aprobada_no_da_datos_a_la_aprobada(s):
        """A aprobada; B, en simulación, con otra clave, otra autoridad y otra política. Lo que recoge B no puede puntuar a A"""
        s.R.emitir();s.sella();o=sello_prueba.Recolector(s.tmp/'o',OTRA);(s.pz/'recolector.pem').write_bytes(o.pub);(s.pz/'tsa.pem').write_bytes(OTRA.pem);(s.pz/'politica.json').write_text(json.dumps(dict(POL,modo='SIMULACION')));s.R.version('B')
        with mock.patch(__name__+'.REC',o):s.cinco()
        a=s.R.informe()['cohortes'][0];s.assertEqual((a['sesiones'],a['fechas_completas']),({'pendiente':16,'sellada tarde':4},0))
    def test_chatgpt4_recogido_antes_de_aprobar(s):
        """cinco recogidas firmadas antes de aprobar B y anotadas después no puntúan a A; una nueva, posterior a la aprobación, sí"""
        s.R.emitir();s.sella();p=s.pz/'evaluacion.py';p.write_text(p.read_text()+'#\n');s.R.version('B sin aprobar');L=[]
        for d in('05','06','07','08','11'):
            for f in r.FONDOS:s.v[f]['2027-01-'+d]=round(s.v[f][max(s.v[f])]*1.004,4)
            s.t=dt.datetime.combine(r.F('2027-01-'+d)+DIA,dt.time(5,15),U);L.append(s.doc())
        s.t=dt.datetime(2027,1,12,6,15,tzinfo=U);s.aprueba();[s.R.vl(d) for d in L]
        a=s.R.informe()['cohortes'][0];s.assertEqual((a['sesiones'],a['fechas_completas']),({'pendiente':16,'sellada tarde':4},0))
        s.t+=dt.timedelta(minutes=1);s.R.vl(s.doc());a=s.R.informe()['cohortes'][0];s.assertEqual((a['sesiones'],a['fechas_completas']),({'evaluable':16,'sellada tarde':4},1))
    def test_aprobacion_sin_sello_no_vale(s):
        """la hora del ordenador no prueba cuándo se aprobó: sin sello, la aprobación no surte efecto; con él, solo desde su hora"""
        s.R.emitir();s.sella();p=s.pz/'evaluacion.py';p.write_text(p.read_text()+'#\n');s.R.version('B');s.aprueba(sella=False);s.cinco();i=s.R.informe()['cohortes'];s.assertEqual((i[0]['fechas_completas'],i[1]['modo'][:10]),(0,'SIMULACIÓN'))
        d=s.doc(gen=s.t+dt.timedelta(seconds=1));s.t+=dt.timedelta(seconds=1);s.sella();s.R.vl(d);s.assertEqual(s.R.informe()['cohortes'][0]['fechas_completas'],0)      # misma hora: ambiguo, no vale
        s.t+=dt.timedelta(seconds=2);s.R.vl(s.doc());s.assertEqual(s.R.informe()['cohortes'][0]['fechas_completas'],1)
        def antes(E):next(e for e in E[::-1] if e['tipo']=='vl')['datos']['recogida']['inicio']='2027-01-20T00:00:00Z'
        s.rehace(antes);s.no('.',s.R.verificar)
    def test_entradas_y_cierres_recogidos_antes_de_aprobar(s):
        """lo mismo para las entradas y los días sin VL"""
        s.R.emitir();s.sella();p=s.pz/'evaluacion.py';p.write_text(p.read_text()+'#\n');s.R.version('B')
        for d in('05','07','08','11'):
            for f in r.FONDOS:s.v[f]['2027-01-'+d]=round(s.v[f][max(s.v[f])]*1.004,4)
        s.t=dt.datetime(2027,1,12,5,15,tzinfo=U);d=s.doc();s.t+=dt.timedelta(hours=1);s.aprueba();s.R.vl(d);S=s.R.estado();s.assertEqual(S.ventana('World',S.cohortes[-1]['id'])['fechas'][-1],'2027-01-04');s.assertEqual(s.R.cierres(),[]);s.assertEqual(s.R.emitir()['World'],'ya emitida')
        s.R.vl(s.doc());s.assertEqual(len(s.R.cierres()),4);s.assertEqual(set(s.R.emitir().values()),{'emitida'});s.assertEqual(s.em()[-1]['sin_origen'],[]);s.R.verificar()
    def test_version_ajena_no_estorba_ni_ayuda(s):
        """A → B ajena → A': ni los VL ni los cierres ni las entradas de B pasan a A o a A'; con recogidas propias de A' aprobada, A termina y A' puntúa"""
        v0={k:(s.pz/k).read_bytes() for k in r.CONFIANZA};s.R.emitir();s.sella();s.dia('2027-01-05');o=sello_prueba.Recolector(s.tmp/'o2',OTRA);(s.pz/'recolector.pem').write_bytes(o.pub);(s.pz/'tsa.pem').write_bytes(OTRA.pem);s.R.version('B');s.aprueba()      # aprobada, pero con otra confianza
        with mock.patch(__name__+'.REC',o):
            v=s.v;s.v={f:dict(x) for f,x in v.items()}
            for d in('06','07','08','11'):s.dia('2027-01-'+d,k=1.05)
            s.R.emitir();s.assertEqual(s.R.cierres(),[]);s.v=v
        [(s.pz/k).write_bytes(b) for k,b in v0.items()];s.R.version("A'");X=s.R.estado().cohortes[-1]['id'];s.aprueba();s.assertEqual(s.R.estado().ventana('World',X)['fechas'][-1],'2027-01-05')
        for d in('06','07','08','11','12'):s.dia('2027-01-'+d);s.t+=dt.timedelta(minutes=1)
        c=s.R.informe()['cohortes'];s.assertEqual([x['fechas_completas'] for x in c],[1,0,0]);S=s.R.estado();s.assertEqual(S.primero('World','2027-01-06',c[0]['cohorte'])['vl'],s.v['World']['2027-01-06']);s.assertNotEqual(S.primero('World','2027-01-06',c[1]['cohorte'])['vl'],s.v['World']['2027-01-06'])
        s.R.emitir();s.sella();e=s.em()[-1];s.assertEqual((e['sin_origen'],e['origenes']),([],sorted([c[0]['cohorte'],X])))
        R=r.Registro(s.R.dir,lambda:s.t,s.pz,[S.aprob[X][1]]);i=R.informe()['cohortes'][-1];s.assertEqual((i['modo'],i['sesiones']['entrada sin origen comprobado']),('PRODUCCIÓN',16))      # si falta fuera la aprobación de A, sus datos no sirven
    def test_misma_confianza_sin_aprobar_tampoco(s):
        s.R.emitir();s.sella();p=s.pz/'evaluacion.py';p.write_text(p.read_text()+'#\n');s.R.version('B sin aprobar');s.cinco();s.assertEqual(s.R.informe()['cohortes'][0]['sesiones'],{'pendiente':16,'sellada tarde':4});s.aprueba();s.t+=dt.timedelta(minutes=1);s.R.vl(s.doc());s.assertEqual(s.R.informe()['cohortes'][0]['fechas_completas'],1)
    def test_cierre_de_version_ajena(s):
        s.R.emitir();s.sella();p=s.pz/'politica.json';p.write_text(json.dumps(dict(POL,modo='SIMULACION')));s.R.version('B')
        for d in('05','07','08','11'):s.dia('2027-01-'+d)
        s.assertEqual(len(s.R.cierres()),4);s.assertEqual(s.R.informe()['cohortes'][0]['sesiones'],{'pendiente':16,'sellada tarde':4})
    def test_lector_archivado(s):
        """si cambia el lector de fichas, lo antiguo se vuelve a leer con la copia de entonces"""
        s.R.emitir();p=s.pz/'recolector.py';p.write_text(p.read_text()+'#\n');s.R.version('lector nuevo');s.t+=DIA;s.v['World']['2027-01-05']=101.;s.no('otra versión del recolector',s.R.vl,s.doc())
        g=pathlib.Path.read_bytes;f=lambda b:g(p if b==r.AQUI/'recolector.py' else b)
        with mock.patch.object(pathlib.Path,'read_bytes',f),mock.patch.object(r.recolector,'lee',lambda *a:1/0):s.assertEqual(s.R.verificar()['rehechas'],4)
class Modo(Caso):
    def test_chatgpt2_1_autoridad_propia_no_da_fechas(s):
        """su caso: VL y autoridad fabricados. Sin aprobación, todo es simulación y no cuenta"""
        s.R=s.simula();s.R.vl(s.doc());s.R.emitir();s.sella();s.cinco();i=s.inf();s.assertEqual((i['fechas_completas'],i['fechas_simuladas'],i['faltan_para_la_mirada']),(0,1,250));s.assertIn('SIMULACIÓN',i['modo']);s.assertNotIn('casillas',i);s.no('simulación',s.R.decidir);s.no('no se puede aprobar',s.R.aprobar,json.dumps(s.R.plantilla()).encode())
    def test_anotar_la_aprobacion_no_basta(s):
        """quien controla el registro puede escribir una aprobación; sin la huella que guarda el titular fuera sigue siendo simulación"""
        s.R.emitir();s.sella();s.cinco();s.assertEqual(s.inf()['fechas_completas'],1)
        for h in((),('0'*64,)):R=r.Registro(s.R.dir,lambda:s.t,s.pz,h);i=R.informe()['cohortes'][0];s.assertEqual((i['fechas_completas'],i['fechas_simuladas']),(0,1));s.no('simulación',R.decidir)
    def test_aprobacion_no_valida(s):
        R=r.Registro(s.tmp/'r3',lambda:s.t,s.pz);R.iniciar(s.H,'x');P=R.plantilla()
        for k,v in(('cohorte','0'*64),('autoridad_sha256','0'*64),('politicas_sello',['1.9']),('recolector_sha256','0'*64),('texto',None)):s.no('no corresponde',R.aprobar,json.dumps(dict(P,**{k:v})).encode())
        s.no('ilegible',R.aprobar,b'x');s.aprueba(R);s.no('ya está',R.aprobar,json.dumps(P).encode());s.assertEqual(P['autoridad_sha256'],r.sha(__import__('ssl').PEM_cert_to_DER_cert(TSA.pem.decode())))
    def test_emitido_antes_de_aprobar_no_cuenta(s):
        R=s.R=r.Registro(s.tmp/'r4',lambda:s.t,s.pz);R.iniciar(s.H,'x');R.vl(s.doc());R.emitir();s.sella();s.aprueba();s.cinco();i=s.inf();s.assertEqual((i['sesiones'],i['fechas_completas']),({'anterior a la aprobación':20},0))
    def test_sin_calendario_oficial_no_se_aprueba(s):
        def q(t):j=json.loads(t);j['Emergentes']['calendario']=None;return json.dumps(j)
        R=r.Registro(s.tmp/'r5',lambda:s.t,s.piezas('p5',TSA.pem,fondos__json=q));R.iniciar(s.H,'x');s.no('Emergentes: falta su calendario',R.aprobar,json.dumps(R.plantilla()).encode())
    def test_calendario_caducado(s):
        def q(t):j=json.loads(t);j['World']['calendario']['hasta']='2027-01-08';return json.dumps(j)
        R=r.Registro(s.tmp/'r6',lambda:s.t,s.piezas('p6',TSA.pem,fondos__json=q));R.iniciar(s.H,'x');s.assertIn('sin calendario',R.emitir()['World'])
class Decision(Caso):
    def test_chatgpt_3_solo_fechas_completas(s):
        s.R.emitir();s.sella()
        for d in('05','06','07','08'):s.dia('2027-01-'+d)
        s.assertEqual(s.inf()['fechas'],{'pendiente':1});s.dia('2027-01-11',f=['World']);s.assertEqual(s.inf()['fechas_completas'],0);s.R.emitir();s.sella();s.assertEqual(s.inf()['fechas'],{'pendiente':2})
        for f in r.FONDOS[1:]:s.v[f]['2027-01-11']=s.v[f]['2027-01-08']
        s.t+=dt.timedelta(minutes=1)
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
    def test_chatgpt2_decision_rehecha_con_lo_archivado(s):
        """una decisión se rehace con el evaluador de su versión; si no se puede, la verificación falla en vez de contarla aparte"""
        p=s.pz/'evaluacion.py';t=p.read_text();p.write_text(t.replace('((250,.01),(500,.04));BLOQUE=25','((2,.01),(4,.04));BLOQUE=1').replace('T975={','T975={1:{.01:63.6567,.01/3:190.984},'));s.assertNotEqual(t,p.read_text());s.R.version('miradas cortas, solo para la prueba');s.aprueba()
        import importlib.util as u;m=u.module_from_spec(q:=u.spec_from_file_location('corta',p));q.loader.exec_module(m)
        s.R.emitir();s.sella();s.dia('2027-01-05');s.R.emitir();s.sella();[s.dia('2027-01-'+d) for d in('06','07','08','11','12')]
        with mock.patch.object(r.evaluacion,'decide',m.decide):e=s.R.decidir()
        s.assertEqual((e['datos']['mirada'],len(e['datos']['fechas'])),(2,2));v=s.R.verificar();s.assertEqual(v['decisiones'],1);i=s.inf();s.assertEqual(len(i['decisiones']),1);i=r.Registro(s.R.dir,lambda:s.t,s.pz).informe()['cohortes'][-1];s.assertEqual((i['decisiones'],i['decisiones_sin_aprobacion_contrastada']),([],1))
        a=s.R.ruta.read_text()
        def cambia(E):E[-1]['datos']['resultado']='seguir'
        s.rehace(cambia);s.no('decisión alterada',s.R.verificar);s.R.ruta.write_text(a);h=s.R.art/'piezas'/s.R.actual()['evaluacion.py'];h.unlink();s.no('falta el archivo',s.R.verificar)
if __name__=='__main__':unittest.main()
