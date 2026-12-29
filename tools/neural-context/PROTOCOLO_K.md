# X36-K · calibración, referencia sencilla y actualización diaria · 29/12/2026
Escrito antes de calcular. Pesos congelados, sin reentrenar ni elegir nada en las pruebas. Mismos 4.096 y 1.287 orígenes que ChatGPT, D+1 a D+5. 2022–2024 no se lee.
1. Reproducir la auditoría: cobertura Q10–Q90, pinball y Brier, con remuestreo conjunto por bloques de 30 fechas y 2.500 réplicas.
2. Calibración por fondo y sesión (20 casillas por prueba): cobertura, fracción bajo Q10 y sobre Q90. Casilla mal calibrada = intervalo del 95 % que excluye el 80 %. Con 20 casillas, 1 saldría por azar.
3. Referencia sencilla EWMA: volatilidad con λ = 0,94 (valor habitual, no ajustado) y cuantiles normalizados de 2004–2014 por fondo y sesión. Una red de precio merece seguir solo si su pinball Y su pérdida Q10/Q90 mejoran a EWMA con intervalo sin cero en LAS DOS pruebas.
4. Actualización diaria: un único factor de anchura por fondo y sesión, que empieza en 1; log s sube γ·(fallo − 0,20) con cada resultado vencido, γ = 0,02 (fijo, no se prueba otro). Un resultado a h sesiones se usa solo a partir del origen t+h+1, porque el VL se conoce con un día de retraso. Éxito: la cobertura se acerca al 80 % sin empeorar el pinball, en las dos pruebas. Control: alterar los VL posteriores a una fecha no puede cambiar ninguna banda anterior.
5. Ningún resultado elige variante para la app: sería retrospectivo.
