#!/usr/bin/env bash
# Arranca AWS Emulator en Docker, sin telemetría y con los puertos solo en 127.0.0.1.
# La primera vez construye la imagen (un par de minutos).
#
# Uso:   bash labs/emulador/arrancar.sh      y después   . labs/emulador/emu-env.sh
# Parar: bash labs/emulador/parar.sh         (se pierde todo lo creado: el estado vive en memoria)
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
command -v docker >/dev/null 2>&1 || { echo "Necesitas Docker instalado y en marcha." >&2; exit 1; }
# La carpeta compartida debe existir y ser tuya, o el SDK no podrá leer las llaves del emulador.
mkdir -p "$HOME/.aws/emulator"
export EMU_UID="$(id -u)" EMU_GID="$(id -g)"
docker compose -f "$AQUI/compose.emulador.yml" up -d --build --wait
echo
echo "Emulador en marcha: $(docker compose -f "$AQUI/compose.emulador.yml" exec -T emulador aws-emulator --version 2>/dev/null | head -1)"
echo "Ahora carga las variables en esta terminal:  . labs/emulador/emu-env.sh"
