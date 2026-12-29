# X36-V · contraste de dirección, cuantiles y volatilidad · 29/12/2026
Escrito antes de calcular nada de volatilidad. Usa solo predicciones ya hechas (X36 corte A y las cuatro redes de ChatGPT, reproducidas). No se entrena.
- Mismos orígenes para todos: los de ChatGPT (15 cierres posteriores) que también están en X36. Sesiones D+1 a D+5.
- Error de la mediana; acierto equilibrado de la dirección; pérdida cuantílica; cobertura del 80 %; pérdida solo de Q10 y Q90 (la anchura, es decir, la volatilidad prevista).
- Volatilidad: sigma prevista = (Q90−Q10)/2,563; se compara con el movimiento real por QLIKE = log(s²)+m²/s² y por correlación de rangos con |movimiento|.
- Referencia: trayectoria típica (cuantiles de entrenamiento por fondo y sesión × volatilidad propia de 20 sesiones).
- SEÑAL DE VOLATILIDAD si una red con contexto baja la pérdida de Q10/Q90 Y el QLIKE frente a la referencia y frente a su propia versión solo con precio, intervalo del 95 % sin cero, en las DOS pruebas. Lo que salga es retrospectivo: solo lo confirmarían emisiones reales.
