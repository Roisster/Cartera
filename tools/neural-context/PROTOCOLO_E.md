# X36-E · prueba incremental con sorpresas monetarias · 29/12/2026
Escrito después de ver X36 (corte B) y ANTES de tener los datos de sorpresas de la Fed (USMPD) y el BCE (EA-MPD).
- Fuentes y limpieza: las de NEURAL-CONTEXT-eventos.zip (ChatGPT), con sus tres fechas de 2025 corregidas. Primero se reproduce su recuento (368 acontecimientos, 1.452 filas).
- Variables por banco: sorpresa a 1 año y a corto plazo en unidades de 10 pb, sin componentes ajustados a toda la muestra; magnitud; hay acontecimiento en los últimos 14 días; antigüedad; sorpresa que se apaga con la antigüedad; sorpresa por VIX previo y por la rentabilidad previa de 5 sesiones del propio fondo. Disponibles desde el día natural SIGUIENTE. Las reacciones posteriores no entran nunca.
- Misma red, cortes, semillas (5) y divisiones de X36. Tres comparaciones: O+E frente a O; O+M+E frente a O+M; TODOS+E frente a TODOS.
- MEJORA si, en las dos pruebas, el error de N+1 a N+5 baja con intervalo del 95 % sin cero Y el error del movimiento posterior a N baja frente a la tendencia fija. Además se mira solo en los días con acontecimiento reciente (hasta 5 días).
- Descriptivo: pendiente de la continuación (desde el primer cierre posterior) sobre la sorpresa, por banco y fondo, estimada en 2004–2014 y comprobada después.
- 2022–2024 no se lee.
