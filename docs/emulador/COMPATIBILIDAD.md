# AWS Emulator y este curso: qué se puede practicar en local

**Veredicto: el emulador aporta valor y conviene integrarlo, pero como un banco de práctica intermedio.
No reemplaza la cuenta real en la mitad de los labs que tocan AWS.**

Esta página resume lo que se midió. El detalle línea por línea está en
[`matriz-generada.md`](matriz-generada.md) y el plan de cambios en [`PLAN-REFACTOR.md`](PLAN-REFACTOR.md).

## Qué es

[AWS Emulator](https://github.com/aws/aws-emulator) es un emulador local y oficial de las APIs de AWS,
publicado por AWS en noviembre de 2026 con licencia CC0. Es un proceso que sirve HTTPS en
`127.0.0.1:9297`; la CLI y los SDK se apuntan a él con variables de entorno. No necesita cuenta ni
tiene costo. El estado vive en memoria y se pierde al detenerlo.

Tres datos de su propio README que condicionan todo lo demás:

- Está pensado para construir y probar. AWS pide no usarlo para producción **ni para probar seguridad**.
- El código lo escriben y actualizan agentes de IA; no se aceptan pull requests. Publica varias
  versiones por día (la etiqueta más reciente al medir era `v1.0.987`).
- Envía telemetría de uso a AWS **activada por defecto**. Se apaga con `--telemetry off`.

## Cómo se midió

| Dato | Valor |
|---|---|
| Fecha | 2026-12-27 |
| Emulador | `aws/aws-emulator`, commit `fe4c42cfe`, compilado desde el código fuente |
| Alcance de la compilación | Los 38 servicios que usa el curso y sus dependencias, no los 459 del proyecto |
| Cliente | AWS CLI 2.44.8 |
| Comandos del curso | Los 226 comandos `aws` de los ejercicios de terminal y los 26 del kit de auditoría |
| Escenarios | 157 comprobaciones de punta a punta en `labs/emulador/verificar.sh` |

Para repetir la medición:

```bash
. labs/emulador/emu-env.sh
```

```bash
bash labs/emulador/verificar.sh docs/emulador/escenarios.txt
```

```bash
node scripts/emulador/extraer-comandos.cjs /tmp/comandos.json && python3 scripts/emulador/ejecutar-comandos.py /tmp/comandos.json docs/emulador/resultados-comandos.json && python3 scripts/emulador/matriz.py
```

## Resultado en números

**Comandos del curso (252):** el emulador entiende 229 (91 %).

| Resultado | Comandos | Qué significa |
|---|---|---|
| Funciona tal cual | 120 | Se puede ejecutar hoy sin cambiar nada |
| Responde, pero pide un recurso | 91 | La API existe; el ejercicio usa ids de ejemplo que hay que crear antes |
| Responde, pero pide un archivo o perfil local | 18 | Falta el `trust.json` o el perfil que el alumno escribe en la lección |
| No implementado | 5 | Cost Explorer (4) y `organizations create-account` (1) |
| Sin máquina real | 3 | `ssm start-session`: no hay instancia a la que conectarse |
| Otros | 11 | Ver `matriz-generada.md` |
| Solo cliente | 4 | `aws configure`, `aws sso login`: no llaman a ninguna API |

**Escenarios de punta a punta (157):** 147 funcionan, 0 fallan y 10 son límites confirmados.

**Kit de auditoría (26 comandos):** 20 funcionan tal cual, 4 piden un recurso con nombre real,
1 exige activar Compute Optimizer (igual que en AWS) y 1 no conecta (`s3control`).

## Lo que funciona bien

Verificado con creación, lectura y, donde aplica, comportamiento real:

- **IAM se hace cumplir en los casos que enseña el curso.** Un usuario sin políticas recibe
  `AccessDenied`; el deny explícito gana; el mínimo privilegio por recurso (un prefijo de S3, una
  ruta de Parameter Store) permite y niega lo correcto; la trust policy con `ExternalId` rechaza a
  quien no lo envía y a quien no está en el trust; el permission boundary limita a un administrador;
  `simulate-principal-policy` y `accessanalyzer validate-policy` responden.
- **S3 completo:** objetos, versiones, ciclo de vida, política de bucket, Block Public Access y
  **URLs prefirmadas que se descargan de verdad**. Una política de bucket con `Deny` bloquea la lectura.
- **Secretos y cifrado:** Parameter Store con `SecureString`, Secrets Manager, KMS con cifrado y
  descifrado reales.
- **Colas:** SQS entrega mensajes y los mueve a la cola de mensajes fallidos tras tres recepciones.
- **Lambda ejecuta el código** de la función (probado con Python).
- **Red y recursos como configuración:** VPC, subnets, rutas, security groups, NAT gateway,
  endpoints, instancias EC2, RDS, ALB, CloudFront, Route 53, ACM, ECR y ECS se crean y se describen.
  Los filtros de auditoría del curso (puerto 22 abierto, base pública, sin cifrar, sin respaldos,
  IMDSv1, volúmenes huérfanos) devuelven lo esperado.
- **Fidelidad en los errores:** CloudTrail rechaza un bucket sin la política correcta, ECS rechaza
  una task de Fargate sin rol de ejecución y Lambda rechaza un rol que no confía en el servicio,
  como hace AWS.

## Lo que no hace

Cada punto es un límite confirmado en `verificar.sh`:

| Límite | Consecuencia para el curso |
|---|---|
| Una instancia EC2 es un registro, no una máquina | Nada de SSH, SSM, Docker en servidor ni despliegues |
| RDS no levanta PostgreSQL | Sin conexión, roles de base, respaldos ni restauraciones reales |
| ECS no arranca contenedores | Sin Fargate real ni balanceo |
| El registro ECR no acepta `docker login` ni `push` | La imagen no se puede publicar en local |
| Route 53, ACM y CloudFront no resuelven ni sirven | Sin DNS, TLS ni CDN reales |
| Los security groups no filtran tráfico | Se audita la regla, no su efecto |
| Cost Explorer no está implementado | Nada de FinOps; tampoco hay factura |
| `s3control` no conecta con el endpoint por IP | El control de Block Public Access de la cuenta falla |
| La condición `aws:RequestedRegion` niega también en la región permitida | La política de bloqueo de regiones no se puede practicar |
| Falta la política administrada `SecurityAudit`; el credential report no lista usuarios nuevos | El rol de auditoría del módulo 16 queda con `ViewOnlyAccess` |

No se evaluó: GuardDuty y Security Hub generando hallazgos (se activan, pero no hay actividad real
que detectar), OIDC desde GitHub Actions, Lambda con Node y **Terraform** (ver "Pendiente").

## Qué partes del curso cubre

De los 75 labs, 27 no tocan AWS (Linux, Docker local, código, documentos). De los 48 restantes:

| Cobertura | Labs | Cuáles |
|---|---|---|
| Local completo o casi | 10 | IAM (m02-l04, m11-l02), VPC y security groups (m03-l01 a l03), S3 prefirmado (m05-l03), Parameter Store (m11-l03), SQS (m14-l02), simulacro de llave filtrada (m13-l02), kit de auditoría (m16-l02) |
| Local parcial: se configura, no se observa el efecto | 13 | Presupuesto (m02-l03), instancia (m04-l01), Lambda (m04-l04), zona DNS y certificado (m06-l01, l02), ECR (m07-l04), logs y alarmas (m10-l01, l02), cifrado, detección y superficie (m11-l04 a l06), auditoría propia (m16-l03), perfiles (m02-l05) |
| Solo cuenta real | 25 | Blindaje de cuenta, SSM, Lightsail, Fargate, RDS, restauración, CloudFront, ALB, Compose en servidor, OIDC y despliegues, Terraform (5, pendiente), monitoreo externo, costos, game day, carga, organización, caso A completo |

Esta clasificación por lab es criterio propio a partir de los servicios verificados; no se ejecutó
cada lab paso a paso.

Por módulo:

| Módulo | Con emulador | Sigue exigiendo cuenta real |
|---|---|---|
| 2 Cuenta, IAM y costos | Roles, políticas y simulación | MFA de root, Identity Center, costos |
| 3 VPC | Toda la construcción y la auditoría de reglas | Conectividad, Session Manager |
| 4 Cómputo | Lanzar y describir; Lambda | Cualquier cosa que corra en una máquina |
| 5 Datos | S3 entero | PostgreSQL, respaldos, restauración |
| 6 Entrega | Crear zona, certificado, distribución | Que resuelva, cifre y sirva |
| 7 Docker | Repositorio y políticas de ECR | Publicar la imagen |
| 8 CI/CD | Pruebas de integración contra el emulador en el pipeline | OIDC y despliegue |
| 9 Terraform | Sin verificar | Sin verificar |
| 10 Observabilidad | Grupos de logs, retención, alarmas definidas | Alarmas que disparan, costos |
| 11 Seguridad en AWS | Mínimo privilegio, secretos, KMS, trail | Detecciones reales |
| 13 Resiliencia | Comandos de contención | Restauración y game day |
| 14 Escalar | Colas y workers | Auto scaling y carga |
| 16 Consultoría | Campo de práctica para auditar | La auditoría de un cliente |

## Dónde está el valor real

Los labs del curso ya cuestan casi cero en una cuenta real si se destruyen. El emulador no ahorra
dinero: quita fricción y riesgo.

1. **Empezar sin cuenta ni tarjeta.** Los módulos 2 y 3 se pueden practicar el primer día.
2. **Equivocarse sin consecuencias.** IAM es el tema donde un error en una cuenta real te deja
   fuera o expone datos. Aquí se reinicia el proceso y listo.
3. **Un campo de práctica para auditar.** Nadie debería crear a propósito una cuenta real mal
   configurada. En el emulador se puede sembrar una, auditarla con el kit, corregirla y volver a medir.
4. **Pruebas de integración en CI.** Probar S3, SQS y Parameter Store en el pipeline sin llaves ni
   cuenta es una práctica de DevOps que el curso hoy no enseña.
5. **Sustituir MinIO en desarrollo** por el mismo emulador que usa el resto del equipo.

## Riesgos

- **Falsa confianza.** Que algo funcione en el emulador no prueba que funcione o sea seguro en AWS.
  Cada lab local debe cerrar con "ahora verifícalo en tu cuenta".
- **Cambia a diario.** Hay que fijar una versión en el curso y volver a medir con frecuencia.
- **AWS desaconseja usarlo para probar seguridad.** Aquí IAM se comportó bien en lo básico, pero un
  resultado del emulador nunca es evidencia para un informe de auditoría.
- **Instalación.** Compilar el proyecto completo pide unos 100 GB de disco; los alumnos deben usar
  los paquetes oficiales o Docker.
- **Telemetría activada por defecto.** Los scripts del curso deben arrancarlo con `--telemetry off`.

## Pendiente

| Qué | Por qué no se pudo | Qué hace falta |
|---|---|---|
| Leer la guía oficial (instalación, Docker, seguridad) | `docs.aws.amazon.com` está bloqueado en el entorno donde se hizo la medición | Permitir ese host |
| Verificar Terraform contra el emulador | No se pudo descargar Terraform ni el provider | Permitir `releases.hashicorp.com` y `registry.terraform.io` |
| Medir con el binario oficial y los 459 servicios | Se compiló una versión recortada | Instalar el paquete oficial |

Reseñas de terceros reportan problemas de Terraform con security groups y S3. Mientras no se mida
aquí, el módulo 9 se trata como "solo cuenta real".
