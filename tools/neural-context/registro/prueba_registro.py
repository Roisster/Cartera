"""python -m unittest prueba_registro -v · datos inventados, reloj simulado"""
import unittest,tempfile,pathlib,datetime as dt,json,os,multiprocessing as mp,numpy as np,registro as r
T0=dt.datetime(2026,12,29,5,15,tzinfo=r.UTC)
def historia(fin='2026-12-28',n=300,sem=1):
    g=np.random.default_rng(sem);d=[];x=r.F(fin)
    while len(d)<n:
        if r.habil(x):d.append(x.isoformat())
        x-=dt.timedelta(1)
    d=d[::-1];return {f:[(a,round(float(b),4)) for a,b in zip(d,100*np.exp(np.cumsum(g.normal(0,.002 if f=='Global Bond' else .009,n))))] for f in r.FONDOS}
class Reloj:
    t=T0
    def __call__(s):return s.t
def _emite(ruta):r.Registro(ruta,lambda:T0+dt.timedelta(minutes=5)).emitir()
class Prueba(unittest.TestCase):
    def setUp(s):
        s.dir=tempfile.TemporaryDirectory();s.ruta=pathlib.Path(s.dir.name)/'r.jsonl';s.k=Reloj();s.R=r.Registro(s.ruta,s.k);s.H=historia();s.R.iniciar(s.H,'prueba')
    def tearDown(s):s.dir.cleanup()
    def em(s,f='World'):return [e for e in s.R.lee() if e['tipo']=='emision' and e['datos']['fondo']==f]
    def ult(s,f='World'):return s.H[f][-1][1]
    def test_repetir_no_cambia_nada(s):
        s.assertEqual(set(s.R.emitir().values()),{'emitida'});a=s.ruta.read_bytes();s.k.t+=dt.timedelta(hours=3);s.assertEqual(set(s.R.emitir().values()),{'ya emitida'});s.R.resolver();s.assertEqual(a,s.ruta.read_bytes())
    def test_fechas_objetivo_y_clase(s):
        s.R.emitir();z=s.em()[0]['datos']['sesiones'];s.assertEqual([x['fecha'] for x in z],['2026-12-29','2026-12-30','2026-12-31','2027-01-04','2027-01-05']);s.assertEqual([x['clase'] for x in z],['estimacion']+['prediccion']*4)
        s.assertEqual(r.objetivos('2027-03-25')[0],'2027-03-29')   # Viernes Santo 26/03
        s.assertEqual(r.limite('2026-12-30').isoformat(),'2026-12-29T23:00:00+00:00')
    def test_emitir_tarde_quita_sesiones(s):
        s.k.t=dt.datetime(2026,12,29,23,0,tzinfo=r.UTC);s.R.emitir();s.assertEqual([x['clase'] for x in s.em()[0]['datos']['sesiones']],['estimacion']*2+['prediccion']*3)
        with tempfile.TemporaryDirectory() as d:
            k=Reloj();k.t=T0+dt.timedelta(days=2);q=r.Registro(pathlib.Path(d)/'x',k);q.iniciar(s.H,'x');s.assertIn('VL atrasado: no se emite',q.emitir().values())
    def test_revision_de_entrada(s):
        s.R.emitir();a=s.em()[0];s.R.vl({'World':[('2026-12-28',s.ult()*1.01)]},'corrección');s.assertEqual(s.R.emitir()['World'],'ya emitida');s.assertEqual(a,s.em()[0]);s.assertEqual(s.R.lee()[-1]['datos']['revisa'],[['World','2026-12-28',s.ult()]]);s.R.verificar()
        s.k.t+=dt.timedelta(days=1);s.R.vl({'World':[('2026-12-29',s.ult()*1.02)]},'x');s.R.emitir();d,v=s.R.entrada(s.R.vls(s.R.lee()),'World');s.assertEqual(v[-2],s.ult()*1.01);s.R.verificar()
    def test_revision_de_resultado(s):
        s.R.emitir();s.k.t+=dt.timedelta(days=2);s.R.vl({'World':[('2026-12-30',s.ult()*1.01)]},'x');s.assertEqual(s.R.resolver(),dict(resultados=1,revisiones=0));i=s.R.informe();s.R.vl({'World':[('2026-12-30',s.ult()*1.03)]},'x');s.assertEqual(s.R.resolver(),dict(resultados=0,revisiones=1));s.assertEqual(s.R.resolver(),dict(resultados=0,revisiones=0));j=s.R.informe();s.assertEqual(i['casillas'],j['casillas']);s.assertEqual(j['revisiones'],1);s.R.verificar()
    def test_revisado_antes_de_resolver_cuenta_el_primero(s):
        s.R.emitir();s.k.t+=dt.timedelta(days=2);s.R.vl({'World':[('2026-12-30',s.ult()*1.01)]},'x');s.R.vl({'World':[('2026-12-30',s.ult()*1.03)]},'x');s.assertEqual(s.R.resolver(),dict(resultados=1,revisiones=1));s.assertEqual([e['datos']['vl'] for e in s.R.lee() if e['tipo']=='resultado'],[s.ult()*1.01]);s.R.verificar()
    def test_dia_sin_vl(s):
        s.R.emitir();s.k.t+=dt.timedelta(days=9);self_p=s.R.informe()['pendientes'];s.R.cerrado('World','2026-12-31');s.assertIsNone(s.R.cerrado('World','2026-12-31'));i=s.R.informe();s.assertEqual((i['pendientes'],i['sin_VL']),(self_p-1,1));s.assertEqual(s.em()[0]['datos']['sesiones'][3]['fecha'],'2027-01-04')
    def test_entradas_no_validas(s):
        a=s.ruta.read_bytes()
        for f,x in(('World',('2026-12-30',100.)),('World',('2026-12-29',0.)),('World',('2026-12-29',float('nan'))),('World',('2026-12-29',s.ult()*2)),('Oro',('2026-12-29',100.)),('World',('29/12/2026',100.))):
            with s.assertRaises((r.Rechazo,ValueError)):s.R.vl({f:[x]},'x')
        s.assertEqual(a,s.ruta.read_bytes())
    def test_grupo_completo_o_nada(s):
        a=s.ruta.read_bytes();v=r.predice;n=[0]
        def falla(*q):
            n[0]+=1
            if n[0]==3:raise RuntimeError('corte')
            return v(*q)
        r.predice=falla
        try:
            with s.assertRaises(RuntimeError):s.R.emitir()
        finally:r.predice=v
        s.assertEqual(a,s.ruta.read_bytes());s.assertEqual(set(s.R.emitir().values()),{'emitida'})
    def test_varios_procesos_a_la_vez(s):
        p=[mp.get_context('fork').Process(target=_emite,args=(s.ruta,)) for _ in range(6)];[x.start() for x in p];[x.join() for x in p];s.k.t+=dt.timedelta(hours=1);s.assertEqual(s.R.verificar()['emisiones'],4)
    def test_reloj_atrasado(s):
        s.R.emitir();s.k.t-=dt.timedelta(minutes=1)
        with s.assertRaises(r.Rechazo):s.R.vl({'World':[('2026-12-29',s.ult())]},'x')
    def test_manipular_se_detecta(s):
        s.R.emitir();t=s.ruta.read_text();L=t.splitlines()
        for m in(t.replace('"h":2','"h":3',1),t[:-20],'\n'.join(L[:2]+L[3:])+'\n',t.replace(',"n":1,',', "n":1,',1)):
            s.ruta.write_text(m)
            with s.assertRaises(r.Rechazo):s.R.verificar()
        s.ruta.write_text(t);s.R.verificar()
    def rehace(s,cambia):
        E=[json.loads(l) for l in s.ruta.read_text().splitlines()];cambia(E);p='0'*64
        for e in E:e['previa']=p;e.pop('huella');e['huella']=p=r.sha(r.canon(e))
        s.ruta.write_text(''.join(r.canon(e)+'\n' for e in E))
    def test_rehacer_toda_la_cadena(s):
        s.R.emitir();h=s.R.lee()[-1]['huella'];t=s.ruta.read_text()
        def q(E):E[1]['datos']['q']['precio'][2][1]+=.001
        def fecha(E):E[1]['datos']['sesiones'][1]['fecha']='2027-01-02'
        def clase(E):E[1]['datos']['sesiones'][0]['clase']='prediccion'
        for c in(q,fecha,clase):
            s.rehace(c)
            with s.assertRaisesRegex(r.Rechazo,'alterad'):s.R.verificar()
            s.ruta.write_text(t)
        # cambiar solo la hora de forma coherente no lo ve la cadena: lo ve la huella guardada fuera
        def hora(E):
            for e in E:e['ts']=e['ts'].replace('05:15','04:15')
        s.R.verificar(h);s.rehace(hora);s.R.verificar()
        with s.assertRaisesRegex(r.Rechazo,'fuera'):s.R.verificar(h)
    def test_cambio_de_version(s):
        v=r.versiones;r.versiones=lambda:{**v(),'modelos':'otro'}
        try:
            with s.assertRaisesRegex(r.Rechazo,'versión'):s.R.emitir()
            s.R.version('prueba');s.assertIsNone(s.R.version('prueba'));s.assertEqual(set(s.R.emitir().values()),{'emitida'});s.assertEqual(s.R.verificar()['rehechas'],4)
        finally:r.versiones=v
        s.assertEqual(s.R.verificar()['rehechas'],0)
    def test_la_emision_no_ve_nada_posterior(s):
        s.R.emitir();a=[s.em(f)[0]['datos'] for f in r.FONDOS];M=r.modelos()
        for i,d in enumerate(['2026-12-29','2026-12-30','2026-12-31'],1):s.k.t=T0+dt.timedelta(days=i);s.R.vl({f:[(d,s.H[f][-1][1]*(1+.03*i))] for f in r.FONDOS},'x');s.R.emitir()
        E=s.R.lee();s.assertEqual(a,[s.em(f)[0]['datos'] for f in r.FONDOS]);n=next(e['n'] for e in E if e['tipo']=='emision');s.assertEqual(r.Registro.calcula(r.Registro.vls(E[:n]),'World',M,E[n]['ts'])['q'],a[0]['q']);s.assertEqual(s.R.verificar()['emisiones'],16)
if __name__=='__main__':unittest.main()
