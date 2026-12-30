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

## Puerta antes de usar la clave
`puerta.py` se ejecuta en un trabajo sin acceso a secretos y otra vez justo antes de usar la clave. Usa el reloj real y no admite excepciones. Exige todo esto:
- **Certificado:** `tsa.pem` es una única autoridad X.509, legible, firmada por sí misma y vigente. Una cabecera de texto no basta.
- **Evidencias:** existe una copia archivada de cada documento y su contenido coincide con la huella anotada.
- **Calendarios:** los cuatro confirmados, sin días dudosos, con más de 21 días por delante e iguales a los cargados. `fondos.json` cita la huella de `calendarios_2027.json`.
- **Aprobación sellada:** el propio registro 77aa220 verifica su cadena. La versión vigente está en producción, sus archivos son los aprobados y la aprobación tiene un sello válido anterior. Su huella coincide con `APROBACION_SHA256`, que el titular guarda fuera del repositorio.
- **Control de producción:** solo la tarea programada de GitHub en `main`, con `RECOLECTOR_ACTIVO` en `si`.

La confirmación del titular es esa aprobación sellada, no un texto: aprobación → versión → `fondos.json` → calendarios → documentos. Cambiar cualquier eslabón cierra la puerta.

Límites: que se abra no demuestra que las fechas sean ciertas, solo que son las que el titular aprobó. Las comprobaciones del entorno orientan dentro de GitHub; quien pueda cambiar `main` puede saltárselas, y por eso `main` y el entorno necesitan protección.

## Lo que ve la app
Las previsiones de la pestaña NEURAL (una sola red, NEURAL-CONTEXT) se guardan solo en el dispositivo, con su reloj y sin sello. La pantalla las llama «Guardada local». Al leerlas se vuelven a revisar forma, fechas, plazos y cuantiles, y se recalculan; si algo no cuadra, quedan en N/D sin tocar el cuaderno. Una hora falsa pero posible no se puede detectar sin sello. No son emisiones del registro y no pueden pasar a él. Borrar los datos del navegador las borra.

## Pasos de activación pendientes
1. Revisión de ChatGPT de la evidencia y la seguridad.
2. Aviso de BlackRock para World y Emergentes. Confirmación del titular de los cuatro calendarios y carga en `fondos.json` con la huella del documento. Decidir dónde se archivan los documentos, porque el repositorio es público y los folletos tienen derechos.
3. Decisión del titular sobre FreeTSA, el criterio de evaluación y la rotación.
4. Proteger `main`, crear el entorno `recolector` y ejecutar `crear_clave.sh`.
5. Fijar las acciones de GitHub por su huella completa en el borrador.
6. Poner la política en `PRODUCCION`, iniciar el registro, sellar la aprobación y guardar su huella en `APROBACION_SHA256`.
7. Ejecutar el registro en un entorno de Python propio, con versión de numpy fijada: el programa se rehace con `python -I`, que no ve los paquetes de usuario.
8. Mover `recoger.yml.borrador` a `.github/workflows/` y poner `RECOLECTOR_ACTIVO` en `si`.
