# Cartera · Motor Patrimonial (versión móvil)

Web instalable para anotar precios y seguir la cartera desde el móvil.
Este repositorio solo contiene el código: los datos de cada persona se guardan en su propio dispositivo y nunca se suben aquí.

## Precio diario de Europa (sombras EU10 y EU20)

- `.github/workflows/europa-diario.yml` se ejecuta los días laborables (20:15 y repesca a las 07:15, hora de Madrid en invierno) y llama a `scripts/europa_diario.py`.
- El script baja el cierre de Xetra del ETF **XMEU** (Xtrackers MSCI Europe UCITS ETF 1C, LU0274209237) desde Alpha Vantage y lo añade a `datos/europa_diario.json`. Solo añade o corrige cierres; nunca borra.
- La clave va en el secreto del repositorio `ALPHAVANTAGE_API_KEY` (Settings → Secrets and variables → Actions). No se escribe en ningún archivo.
- La app lee ese JSON. Hasta el último mes que tiene Curvo usa la serie mensual de Curvo de IE00BDRK7L36; después encadena los cierres de XMEU a partir del cierre de ese mes. Si el JSON falta, la app funciona como antes (Europa se mueve como el World).
