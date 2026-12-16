#!/usr/bin/env python3
"""Baja el cierre diario de Xetra del ETF de MSCI Europe y lo añade a datos/europa_diario.json.

Lo ejecuta la tarea de GitHub «europa-diario» (.github/workflows/europa-diario.yml).
- La clave de Alpha Vantage llega por la variable de entorno ALPHAVANTAGE_API_KEY (secreto del repo). Nunca se escribe ni se imprime.
- Solo añade o corrige cierres; nunca borra fechas anteriores (la respuesta «compact» trae los últimos ~100 días).
- Cada cierre se guarda con su FECHA DE COTIZACIÓN (día de mercado en Xetra), no con la fecha de descarga.
- Si la respuesta no es válida (límite de consultas, símbolo erróneo, precio raro), sale con error y no toca el archivo.
Uso local de prueba sin red:  python3 scripts/europa_diario.py --desde-archivo respuesta.json
"""
import json, os, sys, urllib.parse, urllib.request, datetime as dt

SIMBOLO = "XMEU.DEX"
ISIN = "LU0274209237"
NOMBRE = "Xtrackers MSCI Europe UCITS ETF 1C (acumulación, EUR, Xetra)"
RUTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "datos", "europa_diario.json")
SALTO_MAX = 0.12  # un cambio diario mayor del 12 % se considera dato erróneo


def bajar():
    clave = os.environ.get("ALPHAVANTAGE_API_KEY", "").strip()
    if not clave:
        sys.exit("Falta el secreto ALPHAVANTAGE_API_KEY.")
    q = urllib.parse.urlencode({"function": "TIME_SERIES_DAILY", "symbol": SIMBOLO, "outputsize": "compact", "apikey": clave})
    with urllib.request.urlopen("https://www.alphavantage.co/query?" + q, timeout=60) as r:
        return json.load(r)


def cierres_de(resp):
    if not isinstance(resp, dict):
        sys.exit("Respuesta no reconocida.")
    for k in ("Note", "Information", "Error Message"):
        if k in resp:  # límite diario, clave mal o símbolo erróneo: el texto no incluye la clave
            sys.exit(f"Alpha Vantage no ha dado datos ({k}).")
    meta, serie = resp.get("Meta Data", {}), resp.get("Time Series (Daily)")
    if not isinstance(serie, dict) or not serie:
        sys.exit("La respuesta no trae serie diaria.")
    if str(meta.get("2. Symbol", SIMBOLO)).upper() != SIMBOLO:
        sys.exit("La respuesta es de otro símbolo.")
    out = {}
    for f, v in serie.items():
        dt.date.fromisoformat(f)
        c = float(v["4. close"])
        if not c > 0:
            sys.exit(f"Cierre no válido el {f}.")
        out[f] = round(c, 4)
    return out


def main():
    if "--desde-archivo" in sys.argv:
        resp = json.load(open(sys.argv[sys.argv.index("--desde-archivo") + 1]))
    else:
        resp = bajar()
    nuevos = cierres_de(resp)
    try:
        doc = json.load(open(RUTA))
    except FileNotFoundError:
        doc = {"cierres": []}
    viejos = {f: c for f, c in doc.get("cierres", [])}
    todos = dict(viejos)
    todos.update(nuevos)
    fechas = sorted(todos)
    for a, b in zip(fechas, fechas[1:]):
        if abs(todos[b] / todos[a] - 1) > SALTO_MAX:
            sys.exit(f"Salto sospechoso entre {a} y {b}; no se guarda nada.")
    hoy = dt.date.today().isoformat()
    if any(f > hoy for f in fechas):
        sys.exit("Hay fechas futuras; no se guarda nada.")
    cambios = [f for f in fechas if viejos.get(f) != todos[f]]
    doc.update({
        "simbolo": SIMBOLO, "isin": ISIN, "nombre": NOMBRE, "moneda": "EUR",
        "fuente": "Alpha Vantage TIME_SERIES_DAILY (cierre de Xetra, sin ajustar)",
        "nota_fecha": "Cada fecha es el día de cotización en Xetra (cierre 17:30 CET), no el día de descarga ni un VL de fondo.",
        "empalme": "La app enlaza estos cierres con la serie mensual de Curvo de IE00BDRK7L36 en el último cierre de mes que tenga Curvo.",
        "actualizado": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "cierres": [[f, todos[f]] for f in fechas],
    })
    if not cambios:
        print("Sin cierres nuevos.")
        # se actualiza igualmente la marca «actualizado»: sirve para dar por cerrado un mes
    tmp = RUTA + ".tmp"
    with open(tmp, "w") as fh:
        cab = {k: v for k, v in doc.items() if k != "cierres"}
        txt = json.dumps(cab, ensure_ascii=False, indent=1)[:-2]
        filas = ",\n".join("  " + json.dumps(x) for x in doc["cierres"])
        fh.write(txt + ',\n "cierres": [\n' + filas + "\n ]\n}\n")
    os.replace(tmp, RUTA)
    print(f"{len(cambios)} cierres nuevos o corregidos; último {fechas[-1]} = {todos[fechas[-1]]}.")


if __name__ == "__main__":
    main()
