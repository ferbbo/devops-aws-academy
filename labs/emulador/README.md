# Kit del emulador local

Scripts para practicar parte del curso contra [AWS Emulator](https://github.com/aws/aws-emulator)
en tu equipo, sin cuenta de AWS.

Antes de usarlo, lee qué cubre y qué no: [`docs/emulador/COMPATIBILIDAD.md`](../../docs/emulador/COMPATIBILIDAD.md).

## Instalar y arrancar

Necesitas Docker y AWS CLI v2.

```bash
bash labs/emulador/arrancar.sh
```

El script construye la imagen con el Dockerfile de la
[guía oficial](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html)
(AWS no publica una lista para descargar) y arranca el contenedor:

- sin telemetría;
- con todos los puertos publicados solo en `127.0.0.1`;
- con el rango 9298-9397 para los recursos que tienen endpoint propio.

Para detenerlo o dejarlo vacío:

```bash
bash labs/emulador/parar.sh
```

```bash
bash labs/emulador/reiniciar.sh
```

**Windows:** usa los scripts desde WSL, o el comando de PowerShell de la guía oficial.
**Linux sin Docker:** instala el paquete RPM o Debian y ejecuta `aws-emulator --telemetry off`.

Con AWS CLI v1, RDS, SQS y `aws logs tail` no funcionan contra el emulador.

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

## Practicar una auditoría

```bash
bash labs/emulador/sembrar-cuenta-vulnerable.sh
```

Crea una cuenta con 17 fallos: SSH abierto, base pública y sin cifrar, llaves con permiso de
administrador, secretos en texto plano, sin registro de actividad. Audítala con el kit del curso,
corrígela y mide tu avance:

```bash
bash labs/emulador/comprobar-cuenta.sh
```

La solución de referencia está en `corregir-cuenta.sh`. El script de siembra se niega a ejecutarse
si la CLI no apunta al emulador.

## Archivos

| Archivo | Para qué |
|---|---|
| `arrancar.sh`, `parar.sh`, `reiniciar.sh` | Ciclo de vida del emulador en Docker |
| `emu-env.sh` | Variables que apuntan la CLI y los SDK al emulador |
| `verificar.sh` | 184 comprobaciones del curso contra el emulador |
| `sembrar-cuenta-vulnerable.sh`, `comprobar-cuenta.sh`, `corregir-cuenta.sh` | Campo de práctica de auditoría |
| `ejemplos/terraform/` | Infraestructura del módulo 9, aplicable al emulador o a AWS |
| `ejemplos/ci-integracion.yml` | Pruebas de integración con el emulador en GitHub Actions |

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
