#!/usr/bin/env python3
"""Construye un informe_motor v2 para la app del Motor Patrimonial (R101; vix_mensual desde R102).

Uso: python3 -I herramientas/construir_informe.py entrada.json informes/informe_AAAA-MM-DD.json
La entrada tiene: id, generado (ISO con zona), autor, notas, vix {fecha, valor, fuentes[{nombre,url}], coinciden},
bolsa [{indice, simbolo, via, cierres_semanales: [más reciente primero, al menos 52], fecha}],
fondos_candidatos [{isin, nombre, indice, ter, motivo, serie:{fuente,url,desde,valores}}], ipca (o null).
Opcional (R102): vix_csv = ruta al CSV diario de Cboe (DATE,OPEN,HIGH,LOW,CLOSE; copia pública
https://raw.githubusercontent.com/datasets/finance-vix/main/data/vix-daily.csv). Con él se añade vix_mensual:
el último cierre de cada uno de los 3 últimos meses ya terminados (lo usa el brazo de sombra «Comprar con miedo»).
Calcula: vs_media_200 (cierre / media de 40 semanas - 1), desde_max_12m (cierre / máximo de 52 semanas - 1),
cambio_1m (cierre / cierre de hace 4 semanas - 1). Válido 7 días. Huella = SHA-256 del JSON compacto sin «huella»,
con los números normalizados para que JavaScript (JSON.stringify) escriba exactamente lo mismo.
"""
import json, sys, hashlib, datetime, math, csv

def num(x, d=None):
    if x is None: return None
    if d is not None: x = round(x, d)
    if isinstance(x, float):
        if math.isclose(x, round(x)) and abs(x) < 1e15: return int(round(x))
        if abs(x) < 1e-4: return 0
    return x

def main(src, dst):
    E = json.load(open(src, encoding='utf-8'))
    g = datetime.datetime.fromisoformat(E['generado'])
    bolsa = []
    for b in E['bolsa']:
        c = b['cierres_semanales']
        assert len(c) >= 52, b['indice'] + ': hacen falta 52 cierres semanales'
        last = c[0]; ma = sum(c[:40]) / 40; mx = max(c[:52])
        bolsa.append({"indice": b['indice'], "simbolo": b['simbolo'], "via": b['via'], "fecha": b['fecha'],
                      "cierre": num(last, 4), "vs_media_200": num(last / ma - 1, 4),
                      "desde_max_12m": num(last / mx - 1, 4), "cambio_1m": num(last / c[4] - 1, 4), "confianza": "alta"})
    v = E.get('vix')
    vix = None if not v else {"fecha": v['fecha'], "valor": num(v['valor'], 2), "media_12m": num(v.get('media_12m'), 2),
        "fuentes": v['fuentes'], "coinciden": bool(v['coinciden']),
        "confianza": "media" if (v['coinciden'] and len(v['fuentes']) >= 2) else "baja"}
    cands = []
    for c in E.get('fondos_candidatos', []):
        s = c['serie']
        cands.append({"isin": c['isin'], "nombre": c['nombre'], "indice": c['indice'], "ter": num(c['ter'], 4),
                      "motivo": c.get('motivo', ''), "confianza": "alta",
                      "serie": {"fuente": s['fuente'], "url": s['url'], "desde": s['desde'], "valores": [num(x, 6) for x in s['valores']]}})
    R = {"tipo": "informe_motor", "version": 2, "id": E['id'], "generado": E['generado'], "autor": E['autor'],
         "valido_hasta": (g + datetime.timedelta(days=7)).date().isoformat(),
         "bolsa": bolsa, "vix": vix, "fondos_candidatos": cands, "ipca": E.get('ipca'), "notas": E.get('notas', '')}
    if E.get('vix_csv'):
        ult = {}
        for row in csv.DictReader(open(E['vix_csv'], encoding='utf-8')):
            if row.get('CLOSE'): ult[row['DATE'][:7]] = (row['DATE'], float(row['CLOSE']))
        hoy = g.date().isoformat()[:7]
        meses = sorted(m for m in ult if m < hoy)[-3:]
        R["vix_mensual"] = [{"mes": m, "fecha": ult[m][0], "cierre": num(ult[m][1], 2), "fuente": "Cboe (datasets/finance-vix)"} for m in meses]
    R["huella"] = hashlib.sha256(json.dumps(R, ensure_ascii=False, separators=(',', ':')).encode('utf-8')).hexdigest()
    open(dst, 'w', encoding='utf-8').write(json.dumps(R, ensure_ascii=False, indent=1))
    print(dst, R["huella"])

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
