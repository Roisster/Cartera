# Registro prospectivo de NEURAL-CONTEXT · protocolo (borrador, sin activar)
Objetivo: saber con VL futuros si una red solo con precio aporta algo frente a métodos sencillos. No es una señal de inversión y no influye en órdenes, fechas, S70/VIX ni XP-BRAIN.
1. **Modelos congelados:** `precio` (ChatGPT, solo precio), `red01` (la publicada), `ewma` (λ 0,94), `garch` (1,1; 2004–2014) y `tipica`. No se reentrenan ni ajustan. Sin calendario, macro ni noticias.
2. **Entradas:** los últimos 260 VL conocidos de cada fondo, tal como estaban al emitir. Cada VL se guarda con su hora de llegada. Una corrección se añade; no borra el valor anterior ni cambia emisiones pasadas.
3. **Fechas objetivo:** los 5 días hábiles siguientes al último VL (lunes a viernes salvo 1 de enero, Viernes Santo y 25 de diciembre). Quedan fijas. Si un fondo no publica VL ese día, la casilla se anula; no se mueve a otra fecha.
4. **Predicción o estimación:** una sesión solo cuenta si se emite antes de las 23:00 UTC del día anterior. Las demás se guardan como estimación y no puntúan.
5. **Una emisión por fondo y último VL.** Repetir la orden no cambia nada. Los días sin emitir no se rellenan después.
6. **Prueba externa de la hora:** tras emitir, la última huella se sube a GitHub. Una emisión sin huella subida antes del límite del punto 4 no puntúa. El reloj del ordenador por sí solo no demuestra nada.
7. **Resultado:** cuenta el primer VL recibido. Las revisiones se guardan aparte y se informa de las dos cuentas.
8. **Medidas, por fondo y sesión:** pinball (principal), cobertura de Q10–Q90, error de la mediana y colas. Intervalos por bloques de 30 fechas, 2.500 réplicas.
9. **Cuándo se mira:** a las 125 fechas, solo integridad y cobertura. A las 250 fechas, decisión. Si no concluye, una única ampliación hasta 500.
10. **Criterio a 250 fechas:** la red de precio sigue si su pinball medio mejora a `ewma`, `garch` y `tipica` con intervalo del 95 % sin cero y su cobertura está entre el 75 % y el 85 %. Se retira si alguna de las tres la supera con intervalo sin cero, o si a las 500 no ha ganado. `red01` es solo comparación.
11. **Límite conocido:** en 2025–26, con unas 320 fechas, el intervalo del pinball frente a EWMA fue de unos ±0,005 puntos y la mejor diferencia observada, de 0,002. Con 250 fechas solo se vería una ventaja mayor que la observada.
12. Cambiar código, modelos o protocolo obliga a anotar una versión con su motivo, y la cuenta de fechas empieza de nuevo.
