# Informes de mercado del Motor Patrimonial

Rama solo de datos: la app (https://roisster.github.io/Cartera/) lee `informes/ultimo.json`.
La tarea programada semanal de Claude añade `informes/informe_AAAA-MM-DD.json` y actualiza `ultimo.json`.
Solo datos de mercado públicos (bolsa, VIX, fondos candidatos). Nunca datos personales.
Formato: `informe_motor` versión 2 (ver el LEEME del relevo R101).

## Cómo se genera
1. Datos: cierres semanales de EUNL.DEX, SXR8.DEX y SXRT.DEX (conector Alpha Vantage, TIME_SERIES_WEEKLY), VIX de dos fuentes que coincidan (la primera, el CSV diario de Cboe https://raw.githubusercontent.com/datasets/finance-vix/main/data/vix-daily.csv; la segunda, una web), `vix_csv` con la ruta de ese CSV (añade `vix_mensual`, los cierres de los 3 últimos meses terminados, que usa el brazo de Shadow «Comprar con miedo» desde R102), serie mensual en EUR de Curvo para cada candidato de `informes/candidatos.json`.
2. `python3 -I herramientas/construir_informe.py entrada.json informes/informe_AAAA-MM-DD.json` (calcula medias, caídas y la huella).
3. Copiar a `informes/ultimo.json` y subir a esta rama.
