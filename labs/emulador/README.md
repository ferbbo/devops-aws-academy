# Kit del emulador local

Scripts para practicar parte del curso contra [AWS Emulator](https://github.com/aws/aws-emulator)
en tu equipo, sin cuenta de AWS.

Antes de usarlo, lee qué cubre y qué no: [`docs/emulador/COMPATIBILIDAD.md`](../../docs/emulador/COMPATIBILIDAD.md).

## Instalar y arrancar

Sigue la [guía oficial](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started.html):
paquetes en Linux, Docker en macOS y Windows. Las instrucciones propias del curso están pendientes
(fase 0 del plan).

Arráncalo siempre sin telemetría:

```bash
aws-emulator --telemetry off
```

Necesitas AWS CLI v2. Con la v1, RDS, SQS y `aws logs tail` no funcionan contra el emulador.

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

## Tres avisos

- El estado vive en memoria: al detener el emulador se pierde todo.
- La cuenta del emulador es `000000000000`, no la `123456789012` de los ejemplos del curso.
- Que algo funcione aquí no prueba que funcione o sea seguro en AWS. Confírmalo en tu cuenta.
