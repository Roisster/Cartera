# NEURAL-PATTERNS-01 · investigación, no forma parte de la app
¿Aporta a la red reconocer figuras chartistas? **Sin evidencia de ventaja** con estos detectores, esta red y estos datos; no prueba que sea imposible. No se publica ni se activa; la app no carga nada de esta carpeta.
**Leer CORRECCION.md:** retira el placebo C3, aclara las fechas y etiqueta 156 figuras que nacen ya rotas.
Leer PROTOCOLO.md (sellado en el commit 21bb40d antes de calcular resultados) y SELLO.txt.

| Archivo | Qué hace |
|---|---|
| detectores.py, calibra.py, config.json | motor secuencial de figuras y sus escalas, fijadas con 2004–2014 |
| base.py, filas.py | series sin 2022–2024, orígenes y entradas |
| red.py | misma red, pérdida, semillas y parada que la de precio congelada; solo cambian las entradas |
| evalua.py, evalua_ic.py | comparación pareada; `_10` usa 10 semillas |
| reaccion.py, conjunto.py, frecuencias.py | movimiento tras cada figura, todas juntas, y frecuencias frente al azar |
| control_positivo.py | efecto artificial: qué tamaño vería la red |
| prueba_causal.py, prueba_filas.py | prefijo, añadido, control negativo y entradas completas |
| correccion.py | placebo sintético, sesiones 2–5 y 3–5, figuras nacidas rotas |
| canales_titular.py, ejemplos.py | correcciones del titular y ejemplos reales |

Orden: calibra, prueba_causal, filas, prueba_filas, `red.py A,B,C1,C2,C3a,C3b,C3c,D0,D`, lo mismo con `1,2,3,4,5,6,7,8,9,10`, evalua, evalua `_10`, reaccion, frecuencias, conjunto, control_positivo, ejemplos.
Hace falta en NP_W (por defecto /tmp/w): `gorig/` (panel.json.gz y train.py de XP-NEURAL-01), `gpt3/` (train.py y models.json de NEURAL-CONTEXT pro-model), `modelos_reg.json` (registro/modelos.json) y `fred/` (VIXCLS, DGS2 y DGS10 de FRED y EXR del BCE, pedidos por tramos sin 2022–2024).

## Diferencias con el protocolo sellado
- `reaccion.py` exige 40 días libres de la figura para buscar gemelos: excluye 26 de 4.133 sucesos. Sin ese mínimo, el programa se detenía.
- Añadidos después, solo descriptivos: 10 semillas, `conjunto.py`, efectos artificiales mayores y corrección de Holm en las 20 casillas por fondo y sesión.
- El detector guarda vigiladas las roturas ya sustituidas por otra figura, para no contar de menos las falsas (cambio anterior al sello).

## Límites
- 2018–2021 y 2025–2026 ya estaban vistos; 2022–2024 no se ha leído. World y Emergentes solo tienen clase real desde el 21/08/2025, y entre 2022 y 2024 falta la historia que alimentaría las figuras largas de 2025.
- La comparación entre redes solo distingue efectos grandes; ver control_positivo.txt.
- La detección depende de tolerancias fijadas a priori. Otras definiciones darían otras figuras; no se ha buscado la mejor.
