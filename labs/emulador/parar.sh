#!/usr/bin/env bash
# Detiene el emulador. Todo lo que creaste en él desaparece.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export EMU_UID="$(id -u)" EMU_GID="$(id -g)"
docker compose -f "$AQUI/compose.emulador.yml" down
