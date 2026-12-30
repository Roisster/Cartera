#!/usr/bin/env bash
# Lo ejecuta SOLO el titular, en su equipo y con su sesión de GitHub. La clave privada va de openssl al secreto sin tocar el disco ni la pantalla.
# Uso: bash crear_clave.sh propietario/repositorio recolector.pem
set -euo pipefail
set +x
repo=$1; publica=$2
[ -e "$publica" ] && [ -s "$publica" ] && { echo "Ya hay una clave pública en $publica. Rotarla exige una versión nueva del registro." >&2; exit 1; }
clave=$(openssl genpkey -algorithm ed25519)
trap 'unset clave' EXIT
printf '%s\n' "$clave" | gh secret set RECOLECTOR_CLAVE --repo "$repo" --env recolector
printf '%s\n' "$clave" | openssl pkey -pubout > "$publica"
echo "Clave pública guardada en $publica. Huella para anotar fuera del repositorio:"
openssl pkey -pubin -in "$publica" -outform DER | sha256sum | cut -d' ' -f1
