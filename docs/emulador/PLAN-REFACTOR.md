# Integración de AWS Emulator: qué se hizo

El plan de refactor se ejecutó completo en la rama `feat/emulador-local`. Este documento queda como
registro de lo hecho, de las decisiones y de lo que difiere del plan original.

Base de la decisión: [`COMPATIBILIDAD.md`](COMPATIBILIDAD.md).

## Decisiones tomadas

| Decisión | Resultado |
|---|---|
| Sistema operativo | Docker primero. `arrancar.sh` usa Docker Compose; el paquete de Linux queda como alternativa |
| Alcance | Plan completo |
| Telemetría | Siempre apagada: `--telemetry off` y `EMULATOR_TELEMETRY=off` en todos los scripts |
| Versión | Ver "Diferencias con el plan" |

## Tres bancos de práctica

| Banco | Qué da | Qué no da |
|---|---|---|
| Terminal simulada | Sintaxis de los comandos | Respuestas reales |
| Emulador local | Respuestas reales de la API, IAM que niega, base de datos, balanceador y CDN en puertos locales | Máquinas reales, costos, seguridad comprobada |
| Cuenta real | Todo | Margen para equivocarse |

## Lo que se entregó

**Kit (`labs/emulador/`)**

| Archivo | Función |
|---|---|
| `Dockerfile`, `compose.emulador.yml` | La imagen de la guía oficial y el servicio, con puertos solo en `127.0.0.1` |
| `arrancar.sh`, `parar.sh`, `reiniciar.sh` | Ciclo de vida del emulador |
| `emu-env.sh` | Las variables oficiales que apuntan la CLI y los SDK al emulador |
| `verificar.sh` | 184 comprobaciones de punta a punta |
| `sembrar-cuenta-vulnerable.sh` | Cuenta de práctica con 17 fallos en seis dominios |
| `comprobar-cuenta.sh`, `corregir-cuenta.sh` | Medidor de avance y solución de referencia |
| `ejemplos/terraform/` | Infraestructura del módulo 9 que se aplica contra el emulador o contra AWS |
| `ejemplos/ci-integracion.yml` | Workflow de pruebas de integración con el emulador |

**Contenido**

- `content/emulador.yml`: nivel de cobertura y nota para 49 lecciones, y lab local para 36.
- Lección nueva `m00-l04`, "Tres bancos de práctica".
- Ajustes en `m00-l01`, `m15-l01` y `m16-l03`.

**Interfaz**

- Etiqueta por lección: "Emulador: completo", "Emulador: parcial" o "Requiere cuenta real".
- Labs con dos pestañas, "En local, sin cuenta" y "En tu cuenta de AWS". Los comandos se copian
  con un clic y cada lab local cierra con lo que el emulador no enseña.
- Filtro en la ruta: "Lo que puedo hacer hoy sin cuenta de AWS".
- En la terminal simulada, aviso en los pasos que funcionan tal cual en el emulador.
- En el kit de auditoría, etiqueta en los 20 controles cuyo comando funciona contra el emulador.

**Verificación continua**

- `scripts/emulador/probar-labs.py` ejecuta los 388 comandos de los labs locales.
- El workflow `emulador` mide cada lunes, y en cada pull request que toque estos archivos, con el
  paquete oficial en Docker. Falla si un escenario o un lab deja de comportarse como se espera.
- El build cruza cada paso de terminal con `resultados-comandos.json` y falla si
  `content/emulador.yml` nombra una lección que no existe o un lab mal formado.

## Diferencias con el plan

- **El campo `emulador` no va en el front matter de cada lección**, sino en un archivo único,
  `content/emulador.yml`. El emulador cambia a diario: un solo archivo se actualiza y se prueba
  de una vez.
- **Los pasos de terminal no llevan una marca manual.** El build la deriva de la medición, así no
  puede quedar desfasada.
- **El workflow no abre un pull request automático.** Publica el resultado como resumen y como
  artefacto del job. Abrirlo solo exige activar un ajuste del repositorio que da a GitHub Actions
  permiso de escritura; no lo activé por mi cuenta.
- **La versión no queda fijada a un número.** La guía oficial solo documenta la URL del canal
  `LTS/latest`, y la descarga no era accesible desde el entorno de trabajo para buscar otra. El
  Dockerfile acepta la URL como argumento (`EMULATOR_PKG_BASE`) para fijarla cuando se conozca, y
  `arrancar.sh` muestra la versión en marcha.
- **Un lab más de los previstos:** `m08-l01`, pruebas de integración en CI.
- **De los 13 ejercicios de terminal que leen un archivo local**, 9 lo muestran en la lección y 4
  lo dan por existente en el enunciado. No hacía falta corregir ninguno.

## Verificado en GitHub Actions

El Dockerfile, Compose y `arrancar.sh` no se podían ejecutar en el entorno de trabajo (sin Docker
ni acceso a la descarga del paquete). El workflow `emulador` los ejecutó en el pull request con el
paquete oficial, versión 1.0.1414, y todo pasó con los mismos resultados que la medición local.

## Sin verificar

- El kit se probó solo en Linux. En macOS debería funcionar igual con Docker Desktop; en Windows,
  desde WSL o con el comando de PowerShell de la guía oficial.
- `docker push` al registro emulado y una task de ECS con una imagen real.

## Lo que no hace

- No promete que el emulador sea fiel: lo mide y lo vuelve a medir.
- No convierte a local los labs de servidores, despliegue del backend, dominios reales o costos.
- No usa emuladores de terceros. Si AWS Emulator deja de servir, se retira `content/emulador.yml`
  y el curso sigue funcionando como antes.
