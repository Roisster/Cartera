# NEURAL-PATTERNS-01 · protocolo · 30/12/2026
Encargo del titular (30/12/2026, 05:10). Escrito y sellado antes de calcular ningún resultado posterior a una figura. Experimental: no se publica, no se activa, no toca S70/VIX, XP-BRAIN, la app ni el registro sellado.

**Pregunta.** ¿Aprende la red algo de las figuras chartistas que no tenga ya al leer la trayectoria del VL?

## Datos
Cuatro fondos, panel de XP-NEURAL-01: 2001–2021 y 2025–2026 (World y Emergentes, clase real solo desde el 21/08/2025). El panel no contiene 2022–2024 y el programa se detiene si los encuentra. Solo hay un cierre diario: no hay velas, máximos intradía ni volumen, y no se inventan. Por eso no se detectan figuras que los necesiten y ninguna rotura se confirma con volumen.
Mercado (bloque D): VIX (fecha ≤ D−1), tipos a 2 y 10 años y EUR/USD del BCE (≤ D−2 y ≤ D−1), descargados por tramos sin 2022–2024.
2018–2021 y 2025–2026 ya se han mirado muchas veces: aquí son diagnóstico, no prueba ciega.

## Detectores (detectores.py, config.json)
- **Giros:** zigzag en tres escalas. Un máximo solo se conoce cuando el cierre baja K·σ60 desde él. Se guardan el día del giro y el día en que se conoció; los cálculos usan solo el segundo. K se fija con 2004–2014 para que la distancia mediana entre giros sea 5, 12 y 25 sesiones, sin mirar resultados.
- **Familias:** hombro-cabeza-hombro y su inverso (5 giros), doble techo y doble suelo (4), triángulo ascendente, descendente y simétrico (4), canal alcista, bajista y lateral (4, con las dos paredes tocadas dos veces), consolidación (caja estrecha de 10, 20 o 40 sesiones; umbral = percentil 10 de 2004–2014).
- **Estados:** incompleta (geometría hecha, sin rotura), confirmada (cierre más allá de la línea en 0,5 σ), invalidada (rompe al revés), caducada, sustituida, y falsa (tras confirmarse, vuelve a entrar 0,5 σ en 10 sesiones o menos).
- **Geometría** medida en unidades de σ60 del día: altura, distancia a la línea, inclinación, duración, fuerza de 0 a 1. Las tolerancias se fijan a priori y no se ajustan.
- **Disponibilidad:** `disponible_desde` es el siguiente día laborable al del VL que completa el giro o la rotura. World y Emergentes pueden publicar uno o dos días más tarde.
- **Correcciones de canales del titular:** 4 referencias con corte 22–23/12/2026, revisadas el 25/12/2026. Se usan solo desde esa fecha. El último origen evaluable es anterior, así que no pueden influir en el entrenamiento ni en las métricas; se comparan aparte con el detector.

## Modelos (misma arquitectura, semillas 71/149/311, tasa, épocas y parada que la red de precio congelada)
| | Entradas |
|---|---|
| **A** | red de precio congelada (pesos sin tocar). Control: reentrenada con el mismo programa debe dar los mismos pesos |
| **B** | A + 40 entradas de figuras |
| **C1** | fondo + figuras, sin precio |
| **C2** | A + 12 estadísticos de trayectoria sin figuras (posición en el rango, amplitud, pendiente y ajuste a 10, 20 y 60) |
| **C3** | A + figuras de una serie barajada (placebo, 3 sorteos) |
| **C4** | trayectoria típica + regresión lineal contraída sobre las figuras |
| **D0 / D** | A + mercado / A + mercado + figuras |
Referencias: repetir el VL, trayectoria típica 2004–2014, EWMA 0,94 y GARCH(1,1) congelado.
Entrenamiento 2004–2014; elección de época y de variante, solo 2015–2017. Los resultados posteriores a la figura solo entran en la pérdida del entrenamiento.

## Medidas
Sesiones 1–5 tras el último VL conocido: Q10/Q50/Q90, pinball (principal), error absoluto, cobertura del 80 % y dirección (simple y equilibrada), en conjunto, por fondo y sesión, y en los orígenes con figura activa. La sesión 1 suele haber ocurrido ya cuando se publica el VL: se da también el resultado de 2 a 5.
Diferencias pareadas por origen, con remuestreo circular de bloques de 30 fechas comunes a los cuatro fondos (4.000 réplicas).

## Criterio
«Las figuras aportan» solo si, en 2018–2021 **y** en 2025–2026: (1) pinball de B menor que A, con intervalo sin cero ajustado por 4 comparaciones (98,75 %); (2) menor que C2 y que C3; (3) menor que trayectoria típica, EWMA y GARCH; (4) cobertura entre 75 y 85 %. Aun cumpliéndolo, solo sería candidata a seguimiento con datos futuros; nunca se promociona por este estudio. Ninguna figura suelta sirve de promoción.

## Reacción tras cada figura
Movimiento a 1–5 sesiones **desde la disponibilidad**, en unidades de σ20 y con el signo que predice la figura, menos: (a) la media del fondo en ese periodo, (b) la mediana de la red A y (c) sus 20 días más parecidos en trayectoria (8 variables de A) sin esa figura. Prueba principal: (c) a 5 sesiones, 5 familias × 3 sucesos (incompleta con sesgo, confirmada, falsa) × 2 sentidos, con Holm y con tasa de falsos descubrimientos. Se exige mismo signo y significación en 2004–2017 y repetición en los dos diagnósticos.
Se dará al lado la cifra **retrospectiva** (medida desde el día del último giro, que entonces no se conocía) para mostrar cuánto engaña.
Frecuencias: cuántas incompletas se confirman y cuántas roturas son falsas, frente a 200 series con los mismos rendimientos barajados.

## Pruebas que deben fallar si se usa el futuro
Prefijo (cortar la serie da el mismo estado), añadido (cambiar el futuro no cambia el pasado) y control negativo: una versión con giros centrados debe FALLAR. Control positivo: con un efecto artificial tras las roturas, B debe detectarlo.
