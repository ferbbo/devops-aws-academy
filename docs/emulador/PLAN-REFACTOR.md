# Plan de refactor: integrar AWS Emulator en el curso

Estado: **propuesta, pendiente de aprobación.** En esta rama solo están la medición y el kit de
verificación. Ninguna lección ni la interfaz se han tocado todavía.

Base de la decisión: [`COMPATIBILIDAD.md`](COMPATIBILIDAD.md).

## Objetivo

Pasar de dos bancos de práctica a tres, y decir con honestidad en cada lección cuál sirve:

| Banco | Qué da | Qué no da |
|---|---|---|
| Terminal simulada (ya existe) | Sintaxis de los comandos | Respuestas reales |
| **Emulador local (nuevo)** | Respuestas reales de la API, IAM que niega, estado que cambia, cero riesgo | Máquinas, datos, red, costos |
| Cuenta real (ya existe) | Todo | Margen para equivocarse |

No es objetivo eliminar la cuenta real: 25 de los 48 labs que tocan AWS la siguen necesitando.

## Decisiones que necesito de ti

1. **Sistema operativo de los alumnos.** En Linux hay paquetes; en macOS y Windows el emulador corre
   en Docker. Define qué instrucciones van primero.
2. **Telemetría.** Propongo que todos los scripts del curso lo arranquen con `--telemetry off`.
3. **Versión.** Propongo fijar una versión del emulador en el curso y actualizarla solo cuando la
   verificación automática pase.
4. **Accesos de red** para terminar la medición: `docs.aws.amazon.com`, `releases.hashicorp.com` y
   `registry.terraform.io`.

## Fase 0. Cerrar lo pendiente de la medición

- Leer la guía oficial y escribir la instalación exacta por sistema operativo.
- Medir Terraform contra el emulador con el código del módulo 9. Según el resultado, el módulo 9
  pasa a "local parcial" o se queda en "solo cuenta real".
- Repetir la medición con el paquete oficial en lugar de la compilación recortada.

Criterio de salida: `COMPATIBILIDAD.md` sin filas en "Pendiente".

## Fase 1. Kit del emulador

Todo bajo `labs/emulador/`. Parte ya existe en esta rama.

| Archivo | Estado | Función |
|---|---|---|
| `emu-env.sh` | Hecho | Apunta la CLI y los SDK al emulador |
| `verificar.sh` | Hecho | 157 comprobaciones; base de la matriz |
| `arrancar.sh` | Por hacer | Arranca la versión fijada, sin telemetría, y espera a `/__admin/health` |
| `compose.emulador.yml` | Por hacer | El emulador como servicio para macOS, Windows y CI |
| `sembrar-cuenta-vulnerable.sh` | Por hacer | Crea a propósito unos 20 fallos: puerto 22 abierto, base pública y sin cifrar, sin respaldos, llave con `AdministratorAccess`, IMDSv1, sin trail, volumen huérfano |
| `corregir-cuenta.sh` | Por hacer | La solución de referencia del ejercicio de auditoría |
| `README.md` | Hecho, incompleto | Uso, límites y avisos |

Además, un workflow `emulador.yml` que cada semana instala la última versión, corre `verificar.sh`
y los comandos del curso, regenera la matriz y abre un pull request si algo cambió. El emulador
publica varias versiones al día: sin esto, la matriz caduca en semanas.

## Fase 2. Modelo de contenido e interfaz

**Front matter.** Campo nuevo y opcional por lección, validado por el build:

```yaml
emulador:
  nivel: "completo"          # completo | parcial | no
  nota: "Se crean las reglas, pero no filtran tráfico real."
  lab:
    title: "El mismo lab, en local"
    steps: ["...", "..."]
```

- En `terminal.steps`, un campo `emulador: true` en los pasos que la medición marca como "Funciona".
  El build lo cruza con `resultados-comandos.json` y falla si una lección promete un paso que no pasa.
- `CONTENT_GUIDE.md` documenta el campo y el aviso obligatorio de cierre.

**Interfaz.**

- Etiqueta por lección: "Emulador: completo", "parcial" o "Requiere cuenta real", en la lección, el
  índice y la ruta.
- En el lab, dos pestañas: "En local, sin cuenta" y "En tu cuenta de AWS".
- En la terminal simulada, los pasos verificados muestran "Funciona igual en el emulador".
- En la portada, un filtro "Lo que puedo hacer hoy sin cuenta".
- En el kit de auditoría, un modo "Practicar con la cuenta de ejemplo" que enlaza al script de siembra.

## Fase 3. Labs nuevos o adaptados, por prioridad

**Prioridad 1: donde el emulador es mejor que la cuenta real.**

| Lección | Cambio |
|---|---|
| m02-l04, m11-l02 | Lab de mínimo privilegio en local: crear usuario, ver el `AccessDenied`, ajustar la política, probar boundary |
| m16-l02 | Rol de auditoría con `ExternalId` probado de verdad: asumirlo, fallar sin el id, comprobar que no lee datos |
| m16-l03 y kit | Auditoría de la cuenta sembrada: encontrar los fallos, escribir tres hallazgos, corregir, volver a medir |
| m05-l03 | S3 privado con URL prefirmada; mismo código contra el emulador y contra AWS |
| m13-l02 | Simulacro de llave filtrada: desactivar, negar todo, cuarentena, sin riesgo |

**Prioridad 2: configuración que se puede ensayar antes de pagar.**

| Lección | Cambio |
|---|---|
| m03-l01 a l03 | Construir la VPC y auditar reglas en local, con el aviso de que no circula tráfico |
| m11-l03, m11-l04 | Jerarquía de parámetros y acceso por ruta; KMS |
| m14-l02 | Worker con SQS y cola de fallidos corriendo en tu equipo |
| m08-l01 | Job de CI que levanta el emulador y corre pruebas de integración de S3, SQS y parámetros |
| m15-l01 | El Caso A usa el emulador en desarrollo en lugar de MinIO |

**Prioridad 3: parcial, con aviso claro.** m04-l01, m04-l04, m06-l01, m06-l02, m07-l04, m10-l01,
m10-l02, m11-l05, m11-l06: se añade la variante local solo para la parte de configuración.

**Sin cambios, con etiqueta "Requiere cuenta real".** Los 25 labs de la matriz.

## Fase 4. Contenido nuevo

- **m00-l04, "Tres bancos de práctica".** Cuándo usar cada uno, instalación, y la regla: lo que pasa
  en el emulador se confirma en la cuenta antes de darlo por aprendido.
- **Aviso de consultor en m16-l03.** Un resultado del emulador no es evidencia para un cliente. El
  emulador sirve para entrenar el ojo y para ensayar una corrección antes de aplicarla.
- **Ajuste en m00-l01** (método de estudio) y en la ruta de 8 semanas: semanas 1 y 2 sin cuenta.
- Correcciones que destapó la medición: 18 ejercicios de terminal usan archivos (`trust.json`,
  `taskdef.json`) que la lección no siempre muestra completos; hay que revisarlos uno por uno.

## Fase 5. Verificación y publicación

- `npm run check` valida el campo nuevo.
- Prueba en navegador de las tres etiquetas, las pestañas del lab y el filtro.
- `verificar.sh` y la matriz regenerada con la versión fijada.
- Pull request a `main`. GitHub Pages se publica solo al fusionar.

## Orden y dependencias

```text
Fase 0 ─► Fase 1 ─► Fase 2 ─► Fase 3 (P1 ─► P2 ─► P3) ─► Fase 4 ─► Fase 5
            │                      ▲
            └── sembrar-cuenta ────┘  (P1 de auditoría depende del script)
```

La fase 0 depende de los accesos de red. Las fases 1 y 2 no: pueden empezar ya con lo medido.

## Lo que este plan no hace

- No promete que el emulador sea fiel: lo mide y lo vuelve a medir.
- No convierte labs de máquinas, bases de datos, DNS o costos a local. No se puede.
- No usa emuladores de terceros. Si AWS Emulator deja de servir, se retira la etiqueta y el curso
  sigue funcionando como hoy.
