# X36 · NEURAL-CONTEXT · protocolo · 29/12/2026
Escrito antes de entrenar ninguna red. Une el encargo del titular y las reglas de NEURAL-CONTEXT-fuentes.zip (ChatGPT), cuyo código de alineación se ha reproducido: 18.605 + 1.679 = 20.284 filas, sin huecos.
**Datos ya vistos.** 2018–2021 y 2025–2026 están muy usados (X31 a X35). Lo que salga aquí es retrospectivo y exploratorio. 2022–2024 no se lee en ningún bloque (ni VL, ni mercado, ni macro, ni noticias).

## Dos cortes de información
- **Corte B, principal:** noche del día N (22:00 UTC). Último VL conocido: D, la sesión anterior. Mercado de cierre hasta N; tipos y crédito, hasta la sesión anterior a N; macro con edición (vintage) publicada hasta N; noticias emitidas hasta las 20:45 UTC de N. Se juzgan SOLO N+1 a N+5. El VL de N no se conoce: se estima y no cuenta como acierto.
- **Corte A, conservador (ChatGPT):** solo datos anteriores a la fecha D del VL: mercado y noticias con al menos 1 día natural de desfase; tipos y crédito, 2; macro, 1. Se juzgan D+1 a D+5.

## Bloques
1. **Precio (P):** las 8 variables de la red original más extensión: rentabilidades a 10 y 120, volatilidad 10/60, distancia al mínimo de 60, distancia a la media de 200, tiempo desde el máximo, régimen (volatilidad y tendencia).
2. **Calendario (C):** día de la semana, inicio y fin de mes, trimestre, estación del año, ventana de Navidad, festivo de EE. UU. o Europa próximo, y qué anuncios ya programados (FOMC, IPC, empleo, PIB/PCE, ventas) caen en cada una de las 5 sesiones previstas. Se excluyen los calendarios alterados por los cierres del Gobierno de 2013, 2018–19 y 2025. El FOMC de urgencia no figura como programado.
3. **Mercado y macro (M):** bolsa de EE. UU., Nasdaq, Nikkei, VIX (nivel y cambio), tipos 2 y 10 años, curva, Baa−10 años, petróleo no (llega con días de retraso), EUR frente a USD, JPY, KRW y GBP; macro ALFRED en la edición vigente: IPC, IPC subyacente, empleo, paro, producción industrial, ventas, PCE subyacente, peticiones de paro, IPC zona euro. **Novedad macro** = primera cifra menos la media de las 12 anteriores en esa misma edición, en desviaciones típicas. No es sorpresa frente al consenso y no se llama así.
4. **Noticias (N):** GDELT GKG (04/2013–2021 y 2025–26; con hora desde 19/02/2015; antes, con fecha y un día de desfase). Nueve temas, tono, proporción de noticias muy negativas y relevancia por región del fondo. Cada medida se compara con sus 60 sesiones anteriores. Choque = intensidad por encima de 2,5 desviaciones sin anuncio programado ese día. Incertidumbre de prensa (EPU) por edición ALFRED desde 2014. Sin cobertura: indicador de ausencia, nunca un cero que parezca dato.

## Red
Una sola arquitectura para todas las variantes, sin búsqueda: selección de variables, LSTM de 16, 2 atenciones, 24 sesiones, conexión directa desde la última sesión y entrada de futuro conocido (calendario de las 5 sesiones). Salidas propias Q10, Q50 y Q90 para cada sesión. Pérdida cuantílica más la mediana del movimiento posterior a N. 5 semillas promediadas. Decaimiento 1e-3, abandono 0,2. Parada con validación.
Variantes: **O** (8 variables originales), **P**, **O+C**, **O+M**, **O+N**, **TODOS** (P+C+M+N).
Avance temporal: 2018, 2019, 2020, 2021 y 2025–26; entrenan con objetivos anteriores a los dos años de validación previos (para 2025–26: hasta 2019, validación 2020–21).
**Noticias en igualdad:** además, O, O+N, TODOS-sin-N y TODOS entrenados solo desde 04/2013.

## Referencias
Repetir el precio; tendencia alcista fija (mediana de 2004 al fin del entrenamiento, por fondo y sesión); red publicada XP-NEURAL-TFT-01, congelada; regresión lineal con las mismas entradas que TODOS. En el corte B se dan también repetir y tendencia **sobre el VL de N estimado por la misma variante**, porque comparar con el VL de D premiaría conocer un mercado ya cerrado. La TFT-02 no se usa: ha visto todo el histórico.

## Medidas, por fondo y sesión
Error absoluto del log-VL (%), pérdida cuantílica, acierto de dirección y acierto equilibrado del movimiento posterior a N, giros (la suma de las 5 sesiones siguientes cambia de signo frente a las 5 anteriores: acierto equilibrado), cobertura del 80 %. Intervalos del 95 % por bloques de 20 días, 2.000 repeticiones.

## Criterio (las dos pruebas, 2018–2021 y 2025–2026, corte B)
Un bloque MEJORA si, en la media de 4 fondos y 5 sesiones: (1) su error es menor que el de O entrenada igual, con intervalo sin cero; (2) y menor que la tendencia fija sobre su propio VL de N estimado; (3) acierto equilibrado con intervalo por encima del 50 %; (4) cobertura 75–85 %. Con 5 comparaciones, el intervalo de (1) se da también al 99 %.
Por fondo y sesión (20 casillas) solo se destaca lo que supere el 99,75 % en las dos pruebas.
Si nada cumple: no se cambia la red de la app. Si algo cumple: se propone una confirmación con datos no usados o emisiones reales, sin publicar.

## Estudio de noticias
Días de choque por tema frente a los demás: rentabilidad de 1–5 sesiones antes y después, menos la media del fondo en ese tramo. Separado en días con y sin anuncio programado. Descriptivo; 9 temas × 4 fondos × 2 sentidos, con corrección por número de comparaciones.
