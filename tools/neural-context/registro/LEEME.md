# Registro sellado (borrador, sin activar)
`python -m unittest prueba_registro -v`: 35 pruebas; necesita numpy y openssl 3. Las llamadas «chatgpt_*» repiten su auditoría de f5142bc.
- `modelo.py` modelos y calendario · `registro.py` cadena, sellos, VL y verificación · `evaluacion.py` qué puntúa y decisión · `sello_prueba.py` autoridad inventada solo para pruebas.
- `historia.py` une la serie larga con el VL oficial tras comprobar el solape · `ensayo.py` ensayos con VL pasados · `dosmiradas.py` calibración del criterio (los dos últimos usan archivos del expediente, en /tmp/w).
- Orden diario: `vl precios.json`, `cierres`, `emitir`, `solicitud sello.tsq`, enviar la petición a la autoridad, `recibo sello.tsr`.
## Respuesta a cada punto de la auditoría
| Punto | Solución | Prueba |
|---|---|---|
| 1. Puntuaba sin sello | Sello RFC 3161 con firma comprobada; sin él, nada puntúa | Clase `Sello` (9) |
| 2. VL antes del cierre, ISIN y divisa | ISIN, divisa, ficha, documento archivado y cierre de Nueva York | Clase `VL` (7) |
| 3. Fechas nominales, cohortes y criterio | Solo fechas completas, por cohorte, con decisión escrita en la cadena | Clase `Decision` (3) |
| 4. Versiones sin archivar | Copia de cada pieza y repetición con el código archivado | Clase `Integridad` (5) |
| Cancelación tardía | Anotar con prueba y reapertura explícita | Clase `Cierres` |
| Cuantiles, huecos y sesiones tardías | Forma 5×3, finitos y en orden estricto sin recolocar; huecos y límite guardados | Clase `Emision` |
| Calendario por ISIN | Admitido y probado; falta el calendario oficial de cada fondo | `test_calendario_oficial_por_fondo` |
## Falta antes de activar
Autoridad de sellado real y su certificado en `tsa.pem`, calendario oficial de cada fondo, revisión independiente y autorización del titular.
