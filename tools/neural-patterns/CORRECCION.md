# NEURAL-PATTERNS-01 · corrección factual · 30/12/2026
Responde a la auditoría de ChatGPT sobre 351f8e0, que reprodujo las 2.892 detecciones, los pesos de A y las métricas. No cambian detectores, umbrales, modelos A–D ni el protocolo. 2022–2024 sin leer. Programa: correccion.py.

## 1. Placebo C3: retirado y sustituido
`filas.baraja` mezclaba bloques de todo el panel L, así que en el entrenamiento entraban rendimientos de 2018–2021; en C, los del periodo completo. No era una fuente independiente. Sus cifras (0,3318 y 0,3043) no deben usarse como prueba.
Placebo nuevo: figuras detectadas en series GARCH gaussianas simuladas con parámetros de 2004–2014, sin ningún rendimiento observado posterior. Tres series, misma receta de red.
| Pinball 1–5 | 2018–2021 | 2025–2026 |
|---|---|---|
| B, figuras reales | 0,3309 | 0,3041 |
| Placebo sintético | 0,3319 | 0,3038 |
| B − placebo (IC 95 %) | −0,0010 (−0,0030 a 0,0010) | +0,0003 (−0,0020 a 0,0027) |
B sigue sin distinguirse del placebo.

## 2. Fecha del VL, no de emisión
Todas las mediciones empiezan en la **fecha del VL** que completa la figura o la rotura. No hay registro histórico de cuándo se publicó cada VL. Lo que se llamó «desde que se podía conocer» era eso, no la disponibilidad real. La columna `disponible_desde` pasa a llamarse `siguiente_laborable_estimado`: es una estimación, y la publicación puede tardar más.
Sensibilidad, descontando la primera sesión (2–5) o las dos primeras (3–5):
| B − A (pinball, IC 95 %) | 2018–2021 | 2025–2026 |
|---|---|---|
| 1–5 | +0,0032 (0,0003 a 0,0072) | +0,0022 (−0,0004 a 0,0047) |
| 2–5 | +0,0038 (0,0003 a 0,0086) | +0,0028 (−0,0002 a 0,0058) |
| 3–5 | +0,0045 (0,0002 a 0,0104) | +0,0036 (−0,0001 a 0,0072) |

| Movimiento medio a favor, en σ diarias (sin consolidaciones ni nacidas rotas) | Desde el giro | 1–5 | 2–5 | 3–5 |
|---|---|---|---|---|
| Incompletas (874) | 2,12 | 0,15 | −0,01 | −0,06 |
| Confirmadas (932) | 1,93 | 0,31 | 0,05 | −0,07 |

## 3. Figuras que nacen ya rotas
156 de 2.892 (74 dobles, 45 triángulos, 37 hombro-cabeza-hombro) estaban a más de 0,5 σ fuera de su línea el mismo día en que se completaron. El motor las daba por incompletas y confirmaba la rotura al día siguiente. Ejemplo: doble techo de World del 02/07/2004, confirmado el 05/07. No anticipan ninguna rotura.
- `detecciones_v2.csv` las etiqueta (`nace_fuera_de_linea`, `uso`). El detector sellado no se toca. La red B las recibió como «incompletas», con su distancia a la línea ya negativa: es información del día, no del futuro.
- Repetidas sin ellas las pruebas por figura: 62 en cada ventana y ninguna resiste Holm (mínimo 0,53 en 1–5; 1,00 en 2–5; 0,45 en 3–5).
- Frecuencias sin ellas: el hombro-cabeza-hombro se confirma el 68 % (66 % en series barajadas) y falla el 38 % (46 %); los dobles, 60 % (59 %) y 43 % (46 %); los triángulos, 97 % (98 %) y 38 % (37 %). Canales y consolidaciones no cambian.

**Dos cifras llamativas, sin corregir por número de pruebas:** las incompletas de 2025–2026 sin nacidas rotas dan +0,45 σ en 1–5 (p 0,006), pero baja a +0,26 en 2–5 (p 0,12) y a +0,06 en 3–5 (p 0,71). Las nacidas rotas confirmadas de 2004–2017 dan −0,75 σ (p 0,009), en contra de la figura, y no se demuestra en 2018–2021 (p 0,18). Ninguna es un hallazgo.

## 4. Alcance de la conclusión
**No hay evidencia de ventaja con estos detectores, esta red y estos datos.** No demuestra que las figuras no puedan servir nunca. La prueba solo distingue efectos grandes. Exigir cuatro contactos deja fuera los canales de tres puntos del titular: es un límite de esta definición, no una prueba contra ellos.
