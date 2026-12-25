# XP-ENTRY 101 · experimental
- Entrada recomendada en modo observación. No escribe órdenes, participaciones,
  aportaciones, objetivos ni calculadora S70/VIX. Reusa el reparto de S70 de la
  vista previa o un plan registrado aún íntegramente sin enviar.
- XP-REC-15/02: 709 trayectorias normalizadas de comparables históricos (2015–17),
  cópula empírica, EWMA 0,94, análogos, GIROS-10 y geometría de 3 escenarios con
  anclaje en últimos 10 VL comunes. Banco en xp-entry-bank.js: categorías
  estandarizadas, sin NAV originales, fechas de observación, patrimonios ni
  transacciones del titular. Inferencia exclusivamente en el navegador.
- La regla EV espera si existe un envío futuro con probabilidad simulada >=55%,
  ahorro esperado >=0,05% y score positivo (media menos 0,25 de pérdida
  esperada); si desaparece la ventaja o vence la ventana de 15 sesiones,
  libera. Las fechas TARGET y T+3/3/2/1 son aproximaciones; la valoración
  aplicada la confirma el bróker. El día orientativo de orden es la primera
  sesión antes de las 09:00, conservador para todos.
- Se conserva el día de inicio a partir de la fecha de registro del plan, no
  se presume una nueva nómina o una hora de compra. Con órdenes en tránsito,
  parciales o por conciliar, solo observación.
- El gráfico XP-ENTRY del Núcleo usa cesta técnica de referencia 64/8/8/20
  (no saldo real, ni índice técnico C10 de pesos cambiantes). Las intensidades
  y masas de escenarios no están calibradas para ser señales ciertas. Las
  tres rectas son hipótesis futuras, no canales históricos confirmados.
- xp.entry101.journal.v1: recomendaciones locales originales por plan,
  fecha de orden y cortes conocidos, benchmark fijo y plazos hipotéticos.
  No es el libro de movimientos ni un registro de ejecución del bróker.
- Validación del trasplante: 21 cortes y decisiones Python/JS, señales,
  pendientes, áreas, no información futura, y pruebas de preservación de
  S70/VIX y GIROS. Los resultados económicos son exploratorios y no
  acreditan que se cubran las comisiones de inversión.
- XP-REC-15/03: horizonte de espera todo el mes, predictor 15 sesiones,
  resultado idéntico; predictor 23 sesiones, peor en 2025–26. No cambiar
  el horizonte por ese motivo.

## v102 · geometría C11 exclusivamente visual
El botón XP-ENTRY reemplaza (no duplica) la gráfica del Núcleo. La serie histórica
es exactamente el índice técnico de Núcleo, libre de aportaciones. Se revalúan
las mismas trayectorias del heatmap por los pesos de cesta al último cierre
común, ancladas a su índice real. Si no existen datos de posiciones conciliadas,
se usa 64/8/8/20. La regla EV y sus pesos de decisión no se modifican.

Se conserva el canal principal C10 causal. Se detecta agotamiento por techo
sin alcanzar, suelo perforado y eventual reentrada. C11 genera candidatos
paralelos a partir de pivotes históricos separados en ambas bandas; exige
tres contactos, alternancia, duración, tolerancia y que las zonas de calor
apoyen la estructura. Prioriza una alternativa opuesta cuando se debilita
un canal principal alcista, sin confirmar el cambio antes de datos reales.
Los puntos históricos son observados; la extensión punteada futura es hipótesis.
La selección permanece igual al cambiar el rango visual.

El corte de archivo público del 22/12/2026, emitido para el 28/12, recupera
un canal posible bajista con tres apoyos y tres rechazos. Su masa media dentro
del rango futuro es 32,4% (ponderada, no probabilidad calibrada). En 22 cortes
exploratorios previos se seleccionan 21 candidatos; en los 19 evaluables con
>=10 cierres futuros, la contención estricta media agrupada fue 44,5%.
La evidencia no permite elevarlo a señal de compra. Sin modificación de
S70, EV15, órdenes, participaciones o predicciones archivadas.
