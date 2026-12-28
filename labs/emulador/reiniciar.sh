#!/usr/bin/env bash
# Deja el emulador como recién instalado: lo detiene y lo vuelve a arrancar vacío.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bash "$AQUI/parar.sh"
bash "$AQUI/arrancar.sh"
