# NEURAL-CONTEXT (X36) · investigación, no forma parte de la app
La app no carga nada de esta carpeta. Programas de la comparación por bloques (precio, calendario, mercado y macro, noticias), con las rutas de trabajo /tmp/w del entorno en que se ejecutaron.
Resultado: ningún bloque predice lo que ocurre después de la noche de emisión. Mercado y macro solo estiman mejor el VL del día ya cerrado y aún sin publicar. La red de la app no cambia.
Orden: news.py y alfred3.sh (descargas), datos.py B y A, causal.py, red.py, ev.py, sucesos.py, nowcast.py, sencilla.py. eventos.py y red_e.py son la prueba de sorpresas monetarias.
Los datos no se guardan aquí: FRED/ALFRED, BCE, French y GDELT se descargan de su origen; 2022–2024 no se lee.
ev_e.py mide la prueba de sorpresas; vol.py contrasta dirección, cuantiles y volatilidad con las redes de ChatGPT (necesita sus cuantiles, que se obtienen al ejecutar su train.py).
calib.py: calibración por fondo y sesión, referencia EWMA y actualización diaria de las bandas (metricas_K.csv).

**Leer antes CORRECCION.md:** los anuncios futuros se retiraron el 29/12/2026 y las cifras de O+C, TODOS, TODOS-N y TODOS+E ya no valen.
fuga.py mide el efecto con las filas antiguas (carpeta v1); garch.py contrasta EWMA y GARCH y exporta los modelos del registro; causal.txt es la salida de la prueba de causalidad.
registro/: registro prospectivo sellado, en borrador y sin activar. Reglas en PROTOCOLO_REGISTRO.md; pruebas con `python -m unittest prueba_registro`.
