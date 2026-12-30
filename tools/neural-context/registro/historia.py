"""Prepara la historia inicial: rendimientos de la serie larga, llevados a la escala del VL oficial.
python historia.py serie.json precios.json HASTA salida.json · serie.json: {fondo: [[fecha, valor]]}. Comprueba el solape antes de unir; si no coincide, no escribe nada."""
import sys,json,math,pathlib;from registro import Registro,FONDOS,exige,VENTANA
def une(serie,doc,G,hasta,tol=5e-4):
    _,obs,_=Registro.documento(doc,G);o={}
    for f in FONDOS:
        v={x['fecha']:float(x['vl']) for x in obs if x['fondo']==f};s=dict(serie[f]);c=sorted(set(s)&set(v));exige(len(c)>=5,f'{f}: menos de 5 fechas comunes');k=[math.log(v[a]/s[a]) for a in c];d=max(k)-min(k);exige(d<=tol,f'{f}: la serie larga y el VL oficial difieren {d:.5f}');m=v[c[0]]/s[c[0]];o[f]=[[a,round(v.get(a,s[a]*m),6)] for a in sorted(s) if a<=hasta];exige(len(o[f])>=VENTANA,f'{f}: historia corta');print(f,'fechas comunes',len(c),'diferencia máxima %.6f'%d,'última',o[f][-1])
    return o
if __name__=='__main__':
    a=sys.argv[1:];G=json.loads((pathlib.Path(__file__).parent/'fondos.json').read_text());pathlib.Path(a[3]).write_text(json.dumps(une(json.loads(pathlib.Path(a[0]).read_text()),pathlib.Path(a[1]).read_bytes(),G,a[2]),ensure_ascii=False))
