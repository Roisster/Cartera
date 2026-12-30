# Días sin VL en 2027: evidencia por fondo
Consulta del 30/12/2026. Amplía `registro/calendarios_2027.md`, que se conserva como se auditó. Datos y huellas: `calendarios_2027.json`. Contraste reproducible: `comprueba_calendario.py`.

**Ningún calendario está confirmado ni cargado en `registro/fondos.json`.**

| Fondo | Documento oficial | Contraste con los VL publicados | Situación |
|---|---|---|---|
| Small-Cap, IE00B42W4L06 | Folleto de Vanguard, 29/07/2026 | 02/01/2025 a 22/12/2026: 4 laborables sin VL, los 4 previstos | Propuesto |
| Global Bond, IE00B18GC888 | El mismo | El mismo resultado, 4 de 4 | Propuesto |
| World, IE000ZYRH0Q7 | Folleto de BlackRock, 23/04/2026 | 21/08/2025 a 22/12/2026: 20 sin VL, 17 previstos | Incompleto |
| Emergentes, IE000QAZP7L2 | El mismo | Mismo periodo: 19 sin VL, 9 previstos | Sin evidencia suficiente |

## Vanguard
El folleto define «Business Day» como todos los días salvo sábados, domingos y los que cierra la Bolsa de Londres por Navidad, Año Nuevo o Viernes Santo. Dice también que el VL se calcula en cada «Business Day». Es una regla distinta de la de operaciones («Dealing Day»).

En 2027, según la Bolsa de Londres: **1 de enero, 26 de marzo y 27 de diciembre** (Navidad trasladada). El 28 de diciembre es el traslado de Boxing Day, que el folleto no menciona, así que se espera VL.

Es una deducción a partir de una regla oficial, no una lista fechada de Vanguard. El folleto puede cambiar.

## BlackRock
El folleto dice que el VL se determina en cada «Business Day».
- **World:** días con los mercados relevantes abiertos en Irlanda, Inglaterra y Nueva York. La unión de los tres calendarios explica 17 de 20 ausencias. No explica 24/12/2025, 31/12/2025 ni 01/05/2026. En 2027 el 24/12 cierra Nueva York y el 1 de mayo es sábado, así que la única duda conocida es el **31/12/2027**. Queda el riesgo de ausencias que la regla tampoco prevea.
- **Emergentes:** exige además que estén abiertos los «Significant Markets» (más del 70 % del valor del fondo), y la gestora no publica cuáles son ni sus fechas. No explica 10 de 19 ausencias, entre ellas 17 a 20/02/2026, 25/09/2026 y 09/10/2026.

**Lo que falta:** el aviso de BlackRock Asset Management Ireland a los partícipes con los días de 2027 que no son «Dealing Day» o «Business Day» de cada fondo. El folleto dice que los «Dealing Days» se notifican por adelantado. No está publicado en las páginas consultadas; no se ha contactado con la gestora.
