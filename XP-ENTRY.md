# XP-ENTRY v105 · Fechas de suscripción

En Invertir, S70/VIX sigue calculando el reparto. C22 al 100 % propone una
fecha por línea de compra de ese plan. La app solo muestra una previsión,
sin conexión al bróker. No modifica órdenes, posiciones, importes ni el
historial anterior. C18 sigue disponible para corregir la geometría.

Se supone el cobro el 28 o el viernes anterior si cae en fin de semana.
El primer día de orden es la primera sesión TARGET a partir del cobro.
El plan se identifica por el mes que financia, el siguiente al del cobro.
Se presupone envío manual a las 10 h de Madrid. T+2 para iShares es una
hipótesis ajustable en el dispositivo. Para ambos se cuentan aperturas
estrictamente posteriores. Small Cap usa la segunda apertura contando la
del envío cuando esté abierta y bonos la primera. El calendario de las
gestoras es orientativo. Si falta cobertura o VIX, no se asignan fechas.

Se usan 61 precios por fondo y se toma como referencia el penúltimo cierre
anterior al primer envío. Una vista previa puede cambiar al actualizar los
datos. Se conserva el día de cobro si hay bonos, regla de miedo, historial
insuficiente o línea menor de 2 €. Si la rentabilidad logarítmica de los
últimos 20 cierres de la cesta 80/10/10 de bolsa supera a la de bonos en
más de 3 puntos, cada línea apta espera las sesiones TARGET que quedan
después del primer envío hasta final de mes menos su plazo, con mínimo
cero y máximo cinco. Se comprueba que el VL previsto quede antes del
siguiente cobro. El aviso caduca y no reenvía órdenes ya anotadas.

Los apartados siguientes son el historial de versiones previas.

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

## v103 · C18 en el Núcleo

En Carteras → Núcleo → XP-ENTRY, pulsa **Corregir canal**. A y B definen
la pendiente de una banda y C la paralela. Arrastra, toca un cierre o usa
las flechas y los botones de nivel. **Usar mi canal** confirma la proyección.
El canal manual se mantiene mientras sus anclajes sigan vigentes. Pulsa
**Automático** para volver a la sugerencia sin perder el aprendizaje.

- C18 propone canales con hasta 126 cierres comunes, sin consultar el mapa.
  Busca pivotes confirmados, contactos, contención y proximidad al cierre.
  Si faltan candidatos, usa una regresión de hasta 60 cierres.
- Solo aprende de correcciones confirmadas con la casilla de aprendizaje
  marcada antes de consultar el mapa o la vista clásica en C18. Se conserva
  un ejemplo efectivo por último cierre. Repetir el ajuste antes del contraste
  sustituye ese ejemplo. Los borradores y los cambios tras la consulta quedan
  fuera. Para influir en otra propuesta deben avanzar tanto la fecha de cálculo
  como el último cierre observado.
- Se ponderan las diferencias de geometría frente a la propuesta según el
  parecido de las tendencias a 10, 30 y 60 cierres. El ajuste a la puntuación
  se limita a ±0,14. Una corrección puede no cambiar el candidato ganador.
- **Contrastar con el mapa** muestra el mapa original y el máximo y mínimo
  estimados a partir de sus trayectorias. Cada extremo usa la mediana ponderada
  de la fecha y la mediana del precio condicionada a ella. Corregir el canal
  cambia sus bandas y su solapamiento con el mapa. Ambos comparten datos de
  precios. La coincidencia no demuestra independencia estadística ni acierto.
- La primera proyección diaria se conserva para comparar los ejes con los
  cierres posteriores al vencer el horizonte de 15 sesiones (mínimo 10
  observaciones). La distancia al dibujo del usuario se mide por separado.
- Las correcciones y ejemplos se guardan en localStorage, clave
  `xp.c18.v1.nucleo`. Son locales a esa instalación o navegador. No se
  sincronizan ni entran en la copia general. Borrar esos datos borra el
  aprendizaje. C18 no interviene en EV, S70/VIX, órdenes ni reservas.

## v104 · Una sola vista de canales

C18 es el único trazado de XP-ENTRY y de las fichas de World, Emergentes,
Small Cap y Bonos. Se retiran el desplegable C11, el selector del canal
antiguo y la superposición del canal automático al manual. **Patrimonio**
muestra la evolución de la cartera. **XP-ENTRY · C18** abre el editor del
índice técnico del Núcleo. La falta de datos no activa un canal anterior.

En cada ficha se usan sus VL, sus compras, su precio medio y su historial de
GIROS-10. Las celdas únicamente proceden de la emisión disponible del último
cierre. Un aviso de máximo o mínimo se muestra si está vigente. C18 admite
correcciones aunque falten celdas. La proyección abarca 15 sesiones TARGET
desde el último VL, con evaluación de cierres posteriores a la consulta.
El mapa de un giro y el mapa de precios del índice tienen distinta cobertura.

Cada ISIN mantiene su propia clave local xp.c18.v1.fund.ISIN y el índice
conserva xp.c18.v1.nucleo. Las correcciones de un fondo no entrenan los
otros. El modo automático conserva los ejemplos. Solo se muestra una
geometría a la vez. Sin cambios en la regla de inversión ni en las órdenes.
