# Kit del emulador local

Scripts para practicar parte del curso contra [AWS Emulator](https://github.com/aws/aws-emulator)
en tu equipo, sin cuenta de AWS.

Antes de usarlo, lee qué cubre y qué no: [`docs/emulador/COMPATIBILIDAD.md`](../../docs/emulador/COMPATIBILIDAD.md).

## Instalar y arrancar

Sigue la [guía oficial](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started.html).
En resumen:

- **Linux:** paquete RPM o Debian, para x86_64 y aarch64.
- **macOS y Windows:** una imagen de Docker que construyes tú con el Dockerfile de la guía. AWS no
  publica imagen. Publica los puertos solo en `127.0.0.1`.
- Compilarlo desde el código pide unos 100 GB de disco; no es el camino para un alumno.

Arráncalo siempre sin telemetría:

```bash
aws-emulator --telemetry off
```

Necesitas AWS CLI v2. Con la v1, RDS, SQS y `aws logs tail` no funcionan contra el emulador.
Los scripts del curso para arrancarlo con una versión fijada están pendientes (fase 1 del plan).

## Apuntar la CLI al emulador

```bash
. labs/emulador/emu-env.sh
```

El script usa los archivos que el emulador escribe en `~/.aws/emulator/9297/`: sus llaves, su
certificado y su configuración. Solo afecta a la terminal donde lo cargas.

## Verificar qué funciona

```bash
bash labs/emulador/verificar.sh
```

Arranca antes un emulador limpio. Cada línea es `PASS`, `FAIL`, `LIMIT` (límite conocido) o `FIXED`
(un límite que el emulador ya corrigió).

## Recursos con puerto propio

Una base de RDS, un balanceador, una distribución de CloudFront, un repositorio de ECR y la URL de
una Lambda reciben cada uno un puerto local. Léelo del propio recurso, no lo supongas:

```bash
aws rds describe-db-instances --query "DBInstances[].[DBInstanceIdentifier,Endpoint.Address,Endpoint.Port]" --output table
```

Para peticiones HTTPS a esos puertos, usa el certificado del emulador: `curl --cacert "$AWS_CA_BUNDLE"`.

## Terraform

Funciona con las mismas variables de entorno. Dos ajustes:

- En el provider, `s3_use_path_style = true`; en el backend de S3, `use_path_style = true`.
- No crees `aws_s3_bucket` contra el emulador: el provider llama a S3 Control, que no llega al
  emulador, y se queda reintentando. Crea los buckets con la CLI o déjalos para la cuenta real.

## Cinco avisos

- El estado vive en memoria: al detener el emulador se pierde todo.
- La cuenta del emulador es `000000000000`, no la `123456789012` de los ejemplos del curso.
- Una función Lambda corre en tu equipo con tus permisos, sin aislamiento. Usa solo código del curso.
- No expongas el emulador a la red: los puertos de recursos no piden firma.
- Que algo funcione aquí no prueba que funcione o sea seguro en AWS. Confírmalo en tu cuenta.
