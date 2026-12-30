# Política de autoridad, sellado y clave de recogida (propuesta)
Preparada el 30/12/2026 sobre el registro 77aa220. **Nada está activado.** El programa auditado no se ha modificado.

## Autoridad de sellado
- Propuesta: FreeTSA, `https://freetsa.org/tsr`, RFC 3161, política `1.2.3.4.1`, con lista de revocación obligatoria.
- Al activar, `registro/tsa.pem` sería la raíz de FreeTSA. Antes hay que comparar su huella por una segunda vía.
- Límite: es un servicio gratuito, sin garantía de continuidad y no cualificado eIDAS. Prueba que un archivo existía a una hora, no quién lo hizo.
- Si no hay sello válido antes de las 23:00 UTC del día anterior al VL, esa sesión no cuenta. No se repite con otra autoridad ni se rellena después.
- Cambiar de autoridad, clave o política obliga a una versión nueva del registro. No se mezclan resultados.

## Clave de recogida
- Ed25519, creada solo por el titular con `crear_clave.sh`. La privada pasa de `openssl` al secreto `RECOLECTOR_CLAVE` del entorno `recolector` de GitHub, sin escribirse en disco ni en pantalla. Conviene no guardar copia: si se pierde, se crea otra y otra versión.
- El entorno `recolector` debe admitir solo la rama `main`. Sin revisor obligatorio, porque pararía cada recogida programada.
- En cada ejecución la clave existe unos segundos en un archivo temporal privado, que se borra también si algo falla. Antes se comprueba que corresponde a `recolector.pem`.
- Límite: quien pueda cambiar el flujo en `main` puede usar la clave. Por eso `main` necesita protección y se añade el certificado de procedencia de GitHub.
- En el repositorio solo entra la clave pública. Las recogidas contienen páginas públicas de fondos, sin datos personales ni de cartera.
- Rotación: cada año o ante cualquier sospecha. Una clave comprometida invalida lo recogido desde la fecha de la sospecha.

## Aprobación
- La firma el titular. Guarda la huella fuera del repositorio.
- Orden obligatorio: calendario confirmado, política, claves, aprobación sellada y, solo después, primera recogida.

## Bloqueo por calendario
`puerta.py` se ejecuta dos veces: en un trabajo sin acceso a secretos y justo antes de usar la clave. Se cierra si en cualquiera de los cuatro fondos falta la confirmación del titular, queda un día dudoso, falta la huella de una fuente, lo cargado no es lo confirmado o el calendario caduca en menos de 21 días. También si la política sigue en simulación o falta un certificado. No admite excepciones por parámetro. Que se abra no certifica que las fechas sean ciertas: solo que alguien las confirmó.

## Lo que ve la app
Las previsiones de la pestaña NEURAL (una sola red, NEURAL-CONTEXT) se guardan solo en el dispositivo, con su reloj y sin sello. No son emisiones del registro y no pueden pasar a él. Borrar los datos del navegador las borra.

## Pasos de activación pendientes
1. Revisión de ChatGPT de la evidencia y la seguridad.
2. Aviso de BlackRock para World y Emergentes. Confirmación del titular de los cuatro calendarios y carga en `fondos.json`.
3. Decisión del titular sobre FreeTSA, el criterio de evaluación y la rotación.
4. Proteger `main`, crear el entorno `recolector` y ejecutar `crear_clave.sh`.
5. Fijar las acciones de GitHub por su huella completa en el borrador.
6. Poner la política en `PRODUCCION`, sellar la aprobación y guardar su huella fuera.
7. Ejecutar el registro en un entorno de Python propio, con versión de numpy fijada: el programa se rehace con `python -I`, que no ve los paquetes de usuario.
8. Mover `recoger.yml.borrador` a `.github/workflows/` y poner `RECOLECTOR_ACTIVO` en `si`.
