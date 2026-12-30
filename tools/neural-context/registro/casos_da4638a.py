"""Los cuatro casos de la segunda auditoría de ChatGPT, tal como se comportaban en da4638a. Copiar en la carpeta de ESA versión y ejecutar: python -m unittest casos_da4638a.X"""
import unittest,json;from prueba_registro import *
class X(Caso):
    def cinco(s,L=('05','06','07','08','11')):[s.dia('2027-01-'+d) for d in L]
    def test1(s):s.R.emitir();s.sella();s.cinco();i=s.inf();print('\n(1) y (2) JSON fabricado y autoridad propia: fechas',i['fechas_completas'],'casillas',len(i['casillas']))
    def test3(s):
        A=(s.pz/'modelos.json').read_bytes();s.R.emitir();s.sella();s.cinco();(s.pz/'modelos.json').write_bytes(A+b' ');s.R.version('B');(s.pz/'modelos.json').write_bytes(A);s.R.version('A');s.R.emitir();s.sella();s.cinco(('12','13','14','15','18'));print('\n(3) A-B-A: emisiones y fechas por cohorte',[(c['cohorte'][:8],c['emisiones'],c['fechas_completas']) for c in s.R.informe()['cohortes']])
    def test4a(s):s.R.emitir();(s.pz/'tsa.pem').write_bytes(OTRA.pem);s.R.version('B');s.sella(tsa=OTRA);s.cinco();print('\n(4a) emisión de A sellada con la autoridad de B:',s.R.informe()['cohortes'][0]['sesiones'])
    def test4b(s):
        s.R.manual('World',FI['World']['isin'],'EUR','2026-12-29',str(round(dict(s.H['World'])['2026-12-29']*1.1,4)),'x');s.R.emitir();s.sella();s.cinco();print('\n(4b) VL manual +10 % en la ventana: fechas completas',s.inf()['fechas_completas'])
