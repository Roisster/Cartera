# Inicio: Valor / Aporte satélite

«Valor» conserva el patrimonio total y sus controles. «Aporte satélite», seleccionada inicialmente, compara en euros el valor del Núcleo con Núcleo + resultado acumulado de las demás carteras. El sombreado verde suma ganancias y el rojo resta pérdidas. El principal de las otras carteras queda excluido. No es un pronóstico ni una rentabilidad total.

La comparación usa los movimientos fechados y los cierres disponibles hasta cada fecha. Las aportaciones, retiradas y traspasos se neutralizan al restar el capital neto de cada cuenta. El registro manual sustituye la historia inferida de esa cuenta. Las diferencias de conciliación se muestran como resultado provisional; no se corrigen ni se registran operaciones automáticamente. Las posiciones actuales sin historia completa producen una reconstrucción identificada.

Los proyectos sin precio de mercado mantienen el capital pendiente más los cobros recibidos acumulados, desde la fecha de cada cobro. Una devolución de principal no genera beneficio; una liquidación con pérdida lo reduce. No se devengan intereses esperados. Cobros del proyecto y movimientos manuales superpuestos, mezclas de fondos/proyectos y cierres sin liquidación fechada requieren conciliación y no se suman silenciosamente.

Los puntos se dibujan en fechas con cierre del Núcleo. Un saldo externo arrastrado aparece identificado con su último cierre en el detalle al tocar la gráfica. S/M muestran el último cierre de cada semana/mes. No se modifica la regla S70 ni el diario P1. Gamma continúa como investigación privada; no se publican niveles de proveedores ni objetivos experimentales.

Verificación: `node aporte-satelite.test.cjs` y `node --test movimientos.test.cjs proyeccion.test.cjs periodos.test.cjs zoom.test.cjs`.
