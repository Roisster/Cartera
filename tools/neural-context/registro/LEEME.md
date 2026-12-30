# Registro sellado (candidato, sin activar)
`python -m unittest prueba_registro -v`: 58 pruebas; necesita numpy y openssl 3. Las «chatgpt_*» repiten su auditoría de f5142bc; las «chatgpt2_*», la de da4638a; «chatgpt3_*», la de 90f5555; «chatgpt4_*», la de 48aa63a.
- `modelo.py` modelos y calendario (sin cambios desde da4638a) · `registro.py` cadena, sellos, VL y verificación · `evaluacion.py` qué puntúa y decisión · `recolector.py` guarda y firma las fichas originales, y las lee.
- `politica.json` modo, política de sellado, revocación y margen de la recogida · `tsa.pem` y `recolector.pem` vacíos a propósito.
- `sello_prueba.py` autoridad, clave y fichas inventadas, solo para pruebas · `ensayo.py` ensayos (nunca prueba real) · `historia.py` une la serie larga con el VL oficial · `dosmiradas.py` calibración del criterio · `casos_da4638a.py` los fallos en la versión anterior · `recoger.yml.borrador` tarea de recogida, sin activar.
- Orden diario: recogida, `vl CARPETA`, `cierres`, `emitir`, `solicitud sello.tsq`, enviar la petición, `recibo sello.tsr lista.crl`.
## Segunda auditoría: los cuatro casos se confirman en da4638a
| Hallazgo | En da4638a | Ahora | Prueba |
|---|---|---|---|
| 1. Simulación y producción mezcladas | 1 fecha, 80 casillas | 0 fechas; decidir se rechaza | Clase `Modo` (6) |
| 2. JSON a mano aceptado como oficial | Entraba y puntuaba | Rechazado: hacen falta recibo firmado, sello y página original | `chatgpt2_2`, `recogida_*` |
| 3. A → B → A sumaba | 8 emisiones y 2 fechas en ambas | 4 y 1 en cada una | `chatgpt2_3` |
| 4a. Sello de otra autoridad | 16 sesiones evaluables | 0: «sin sello externo» | `chatgpt2_4a` |
| 4b. VL a mano en la ventana | 1 fecha completa | Emisión excluida; historia congelada | `chatgpt2_4b` |
| Decisiones no rehechas | Se contaban aparte | Se rehacen con lo archivado o falla | `chatgpt2_decision` |
| Revocación | No se comprobaba | CRL obligatoria, archivada y con la fecha del sello | `lista_de_revocacion` |
## Tercera auditoría: confirmada en 90f5555
Con A aprobada y B en simulación con otra clave, otra autoridad y otra política, lo recogido por B daba a A 1 fecha completa y 16 sesiones. Ahora A queda pendiente: 0 fechas. Pruebas: `chatgpt3_*`, `version_ajena_no_estorba_ni_ayuda`, `misma_confianza_sin_aprobar_tampoco` y `cierre_de_version_ajena`.
## Cuarta auditoría: confirmada en 48aa63a
Se comparaba el orden de anotación, no la hora de recogida: cinco recogidas anteriores a la aprobación de B, anotadas después, daban a A 1 fecha completa. Ahora dan 0, y una recogida nueva posterior sí cuenta. Pruebas: `chatgpt4_*`, `aprobacion_sin_sello_no_vale` y `entradas_y_cierres_recogidos_antes_de_aprobar`.
- Al aprobar una versión: `aprobar aprobacion.json`, `solicitud`, enviar la petición, `recibo`. Solo después se recoge.
## Falta antes de activar
1. Calendario oficial de días sin VL de cada fondo (sin él, el programa no deja aprobar). Lo encontrado está en `calendarios_2027.md`.
2. Decisión del titular sobre la autoridad de sellado (probada freetsa.org), el criterio y la activación.
3. Crear la clave del recolector y activar la tarea de recogida.
4. Revisión independiente de esta versión.
