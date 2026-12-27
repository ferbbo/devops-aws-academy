# Plan de refactor: integrar AWS Emulator en el curso

Estado: **propuesta, pendiente de aprobación.** En esta rama solo están la medición y el kit de
verificación. Ninguna lección ni la interfaz se han tocado todavía.

Base de la decisión: [`COMPATIBILIDAD.md`](COMPATIBILIDAD.md).

## Objetivo

Pasar de dos bancos de práctica a tres, y decir con honestidad en cada lección cuál sirve:

| Banco | Qué da | Qué no da |
|---|---|---|
| Terminal simulada (ya existe) | Sintaxis de los comandos | Respuestas reales |
| **Emulador local (nuevo)** | Respuestas reales de la API, IAM que niega, base de datos, balanceador y CDN en puertos locales, cero riesgo | Máquinas reales, costos, seguridad comprobada |
| Cuenta real (ya existe) | Todo | Margen para equivocarse |

No es objetivo eliminar la cuenta real: 13 de los 48 labs que tocan AWS la siguen necesitando
enteros, y otros 22 la necesitan para la parte que el emulador no hace.

## Decisiones que necesito de ti

1. **Sistema operativo de los alumnos.** En Linux hay paquete; en macOS y Windows el emulador corre
   en una imagen de Docker que construye el alumno. Define qué instrucciones van primero.
2. **Telemetría.** Propongo que todos los scripts del curso lo arranquen con `--telemetry off`.
3. **Versión.** Propongo fijar una versión del emulador en el curso y actualizarla solo cuando la
   verificación automática pase.
4. **Alcance.** El plan completo toca unas 35 lecciones. Puedes aprobarlo entero o solo hasta la
   prioridad 1 de la fase 3.

## Fase 0. Medición

Hecho en esta rama:

- Guía oficial leída; las variables de `emu-env.sh` son las que documenta AWS.
- 184 comprobaciones de punta a punta y los 252 comandos del curso medidos.
- Terraform medido: funciona todo menos los buckets de S3.

Pendiente, sin bloquear el resto:

- Medir con el paquete oficial y con Docker. La descarga (`downloads.aws.com`) y la imagen base
  (`public.ecr.aws`) no están permitidas en el entorno de trabajo. La alternativa que propongo es
  medirlo en GitHub Actions, que tiene red abierta, con el workflow de la fase 1.
- Probar `docker push` y una task de ECS con una imagen ejecutable.

## Fase 1. Kit del emulador

Todo bajo `labs/emulador/`. Parte ya existe en esta rama.

| Archivo | Estado | Función |
|---|---|---|
| `emu-env.sh` | Hecho | Apunta la CLI y los SDK al emulador |
| `verificar.sh` | Hecho | 184 comprobaciones; base de la matriz |
| `arrancar.sh` | Por hacer | Arranca la versión fijada, sin telemetría, y espera a `/__admin/health` |
| `Dockerfile` y `compose.emulador.yml` | Por hacer | La imagen de la guía oficial y el emulador como servicio para macOS, Windows y CI, con el rango de puertos de recursos publicado solo en `127.0.0.1` |
| `terraform/` | Por hacer | Provider con `s3_use_path_style` tras una variable `emulador`, y la lista de recursos que no se pueden aplicar en local |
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
| m13-l02, m13-l03 | Simulacros repetibles: llave filtrada y restauración de snapshot con datos, cronometrada |
| m05-l02 | RDS en local: rol de aplicación sin permisos de borrado, conexión solo con TLS |
| m05-l03 | S3 privado con URL prefirmada; mismo código contra el emulador y contra AWS |

**Prioridad 2: la cadena de entrega completa, en tu equipo.**

| Lección | Cambio |
|---|---|
| m03-l01 a l04 | Construir la VPC, auditar reglas y ver la instancia en Session Manager, con el aviso de que no circula tráfico real |
| m04-l04 | Lambda con URL pública, incluido el 403 por permisos |
| m06-l03, m06-l04 | SPA en CloudFront con Origin Access Control; ALB que enruta a una función |
| m07-l04 | Subir la imagen al ECR local y comprobar la etiqueta inmutable |
| m08-l01, m08-l04 | Job de CI que levanta el emulador: pruebas de integración y despliegue de la SPA |
| m09-l01 a l05 | Terraform en local para red, IAM e instancia, con state remoto; los buckets, en la cuenta |
| m10-l02 | Alarmas que disparan al publicar una métrica |
| m11-l03, m11-l04, m14-l02 | Parámetros por ruta, KMS, worker con SQS y cola de fallidos |
| m15-l01 | El Caso A usa el emulador en desarrollo en lugar de MinIO |

**Prioridad 3: parcial, con aviso claro.** m02-l03, m02-l05, m04-l01, m05-l04 (sin `pg_dump`),
m06-l01, m06-l02, m10-l01, m11-l05, m11-l06: se añade la variante local solo para la parte que el
emulador hace.

**Sin cambios, con etiqueta "Requiere cuenta real".** Los 13 labs de la matriz.

## Fase 4. Contenido nuevo

- **m00-l04, "Tres bancos de práctica".** Cuándo usar cada uno, instalación, y la regla: lo que pasa
  en el emulador se confirma en la cuenta antes de darlo por aprendido.
- **Aviso de consultor en m16-l03.** Un resultado del emulador no es evidencia para un cliente. El
  emulador sirve para entrenar el ojo y para ensayar una corrección antes de aplicarla.
- **Ajuste en m00-l01** (método de estudio) y en la ruta de 8 semanas: las tres primeras semanas se
  pueden empezar sin cuenta.
- **Avisos nuevos donde el emulador engaña:** el motor de RDS no es PostgreSQL completo, la
  instancia no es una máquina, los security groups no filtran y Lambda corre sin aislamiento.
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

Nada depende ya de accesos de red: la medición con el paquete oficial se hace en GitHub Actions.

## Lo que este plan no hace

- No promete que el emulador sea fiel: lo mide y lo vuelve a medir.
- No convierte a local los labs de servidores, despliegue del backend, dominios reales o costos.
  No se puede.
- No usa emuladores de terceros. Si AWS Emulator deja de servir, se retira la etiqueta y el curso
  sigue funcionando como hoy.
