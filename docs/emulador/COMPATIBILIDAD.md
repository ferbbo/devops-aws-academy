# AWS Emulator y este curso: qué se puede practicar en local

**Veredicto: el emulador aporta mucho valor y está integrado en el curso. 36 lecciones tienen un lab
en local, sin cuenta de AWS: 13 completos y 23 parciales. Otras 13 siguen exigiendo cuenta real, y
nada de lo que pase en el emulador cuenta como comprobación de seguridad ni de costos.**

Esta página resume lo medido. El detalle línea por línea está en
[`matriz-generada.md`](matriz-generada.md) y el plan de cambios en [`PLAN-REFACTOR.md`](PLAN-REFACTOR.md).

> Corrección respecto a la primera versión de este documento: se habían dado por límites cuatro
> cosas que sí funcionan (PostgreSQL en RDS, el registro de ECR, el balanceador y Session Manager).
> El emulador publica esos recursos en un puerto local propio, no en el puerto estándar, y las
> primeras pruebas miraban el puerto equivocado. La guía oficial lo explica; todo lo de abajo está
> vuelto a medir.

## Qué es

[AWS Emulator](https://github.com/aws/aws-emulator) es un emulador local y oficial de las APIs de AWS,
publicado en noviembre de 2026 con licencia CC0. Es un proceso que sirve HTTPS en `127.0.0.1:9297`;
la CLI y los SDK se apuntan a él con variables de entorno. No necesita cuenta ni tiene costo.

Lo que dice la [guía oficial](https://docs.aws.amazon.com/emulator/latest/userguide/what-is-service.html)
y condiciona todo lo demás:

- **No sirve para probar seguridad.** Evalúa políticas de IAM para los usuarios y roles que creas,
  "pero no de la misma forma que AWS". Una petición que AWS niega puede pasar, y al revés.
- **Una cuenta y una región.** La cuenta es siempre `000000000000`.
- **El estado vive en memoria** y se pierde al detenerlo. No está probado para uso prolongado ni carga.
- **Ejecuta tu código sin aislarlo.** Una función Lambda corre con los permisos de tu usuario.
- **Envía telemetría de uso activada por defecto.** Se apaga con `--telemetry off`.
- **Lo escriben agentes de IA** y cambia varias veces al día (última etiqueta al medir: `v1.0.987`).
- En Linux se instala con paquete RPM o Debian; en macOS y Windows, con una imagen de Docker que
  construyes tú. AWS no publica imagen.

## Cómo se midió

| Dato | Valor |
|---|---|
| Fecha | 2026-12-27 |
| Emulador | `aws/aws-emulator`, commit `fe4c42cfe`, compilado desde el código fuente |
| Alcance de la compilación | Los 38 servicios que usa el curso y sus dependencias, no los 459 del proyecto |
| Clientes | AWS CLI 2.44.8, `psql` 16, Terraform 1.17.3 con el provider `hashicorp/aws` 6.75.0 |
| Comandos del curso | Los 228 comandos `aws` de los ejercicios de terminal y los 26 del kit de auditoría |
| Escenarios | 184 comprobaciones de punta a punta en `labs/emulador/verificar.sh` |
| Labs locales | Los 388 comandos de los 36 labs de `content/emulador.yml`, con `scripts/emulador/probar-labs.py` |

La medición local usó una compilación propia del código. El 2026-12-28, el workflow `emulador`
repitió todo en GitHub Actions con el **paquete oficial, versión 1.0.1414, dentro de Docker**, y
obtuvo exactamente los mismos resultados: 173 escenarios en verde y 11 límites, los 388 comandos de
los labs como se esperaba, y 122 de los 254 comandos del curso funcionando tal cual.

Para repetir la medición, con un emulador recién arrancado antes de cada bloque:

```bash
bash labs/emulador/arrancar.sh && . labs/emulador/emu-env.sh
```

```bash
bash labs/emulador/verificar.sh docs/emulador/escenarios.txt
```

```bash
python3 scripts/emulador/probar-labs.py
```

```bash
node scripts/emulador/extraer-comandos.cjs /tmp/comandos.json && python3 scripts/emulador/ejecutar-comandos.py /tmp/comandos.json docs/emulador/resultados-comandos.json && python3 scripts/emulador/matriz.py
```

El workflow `emulador` hace lo mismo cada lunes con el paquete oficial dentro de Docker.

## Resultado en números

**Escenarios de punta a punta (184):** 173 funcionan, 0 fallan y 11 son límites confirmados.

**Labs locales (36):** sus 388 comandos se comportan como dice cada paso, incluidos los que deben
fallar con `AccessDenied`.

**Comandos del curso (254):** el emulador entiende 231 (91 %).

| Resultado | Comandos | Qué significa |
|---|---|---|
| Funciona tal cual | 122 | Se puede ejecutar hoy sin cambiar nada |
| Responde, pero pide un recurso | 91 | La API existe; el ejercicio usa ids de ejemplo que hay que crear antes |
| Responde, pero pide un archivo o perfil local | 18 | Falta el `trust.json` o el perfil que el alumno escribe en la lección |
| No implementado | 5 | Cost Explorer (4) y `organizations create-account` (1) |
| Otros | 14 | Ids de ejemplo que no existen en Session Manager, S3 Control, URLs de cola de otra cuenta |
| Solo cliente | 4 | `aws configure`, `aws sso login`: no llaman a ninguna API |

**Kit de auditoría (26 comandos):** 20 funcionan tal cual, 4 piden un recurso con nombre real,
1 exige activar Compute Optimizer (igual que en AWS) y 1 no conecta (S3 Control).

## Lo que funciona

Todo esto está verificado con comportamiento real, no solo con que el comando devuelva algo.

**Identidad y permisos**

- Un usuario sin políticas recibe `AccessDenied`; el deny explícito gana.
- Mínimo privilegio por recurso: un prefijo de S3 o una ruta de Parameter Store permiten y niegan
  lo correcto.
- La trust policy con `ExternalId` rechaza a quien no lo envía y a quien no figura en ella.
- El permission boundary limita a un usuario con `AdministratorAccess`.
- `simulate-principal-policy` y `accessanalyzer validate-policy` responden con decisiones.

**Datos**

- **RDS levanta un motor compatible con PostgreSQL** en un puerto local. `psql` se conecta, el
  usuario maestro no es superusuario (como en RDS), un rol de aplicación sin permiso de borrado
  recibe `permission denied`, y las conexiones sin TLS se rechazan.
- **Snapshot y restauración funcionan con datos:** tras borrar la tabla, la instancia restaurada
  desde el snapshot conserva las filas.
- S3 completo: versiones, ciclo de vida, política de bucket, Block Public Access y URLs
  prefirmadas que se descargan.
- Parameter Store con `SecureString`, Secrets Manager y KMS con cifrado y descifrado reales.

**Cómputo y entrega**

- **Lambda ejecuta el código** en Python y en Node.js, y su URL pública responde por HTTPS. Sin los
  dos permisos necesarios devuelve 403, igual que AWS.
- **El balanceador enruta:** una petición HTTP al ALB llega a la función registrada como destino.
- **CloudFront sirve un bucket privado** con Origin Access Control por HTTPS y redirige desde HTTP.
- **El registro de ECR acepta imágenes:** se subió una con un cliente de registro y la etiqueta
  inmutable rechazó la segunda subida. No se probó con el comando `docker push`.
- **Una instancia con perfil de instancia aparece en Session Manager** y `ssm send-command`
  devuelve salida. Sin el perfil no aparece, como en AWS.

**Operación**

- Las alarmas de CloudWatch pasan a `ALARM` cuando la métrica supera el umbral.
- SQS mueve el mensaje a la cola de fallidos tras tres recepciones.
- CloudTrail registra los eventos y rechaza un bucket sin la política correcta.
- Los filtros de auditoría del curso (puerto 22 abierto, base pública, sin cifrar, sin respaldos,
  IMDSv1, volúmenes huérfanos) devuelven lo esperado.

**Terraform**

- El backend de S3 con `use_lockfile` guarda el state en el emulador.
- VPC, subnets, rutas, security groups con sus reglas, roles y políticas de IAM, perfil de
  instancia, parámetro de SSM e instancia EC2 se aplican: 13 recursos de 17.

## Lo que no hace

Cada punto está confirmado en `verificar.sh` o en la guía oficial:

| Límite | Consecuencia para el curso |
|---|---|
| La instancia es un sistema simulado: responde `uname`, pero no tiene Docker ni acepta conexiones | No se despliega nada en ella; los módulos de servidor y de despliegue exigen una máquina real |
| El motor de RDS no es PostgreSQL completo: fallan `pg_dump` y `CREATE INDEX CONCURRENTLY` | Respaldos lógicos y migraciones sin bloqueo se practican en un PostgreSQL real |
| ECS no llegó a tener tareas en ejecución en la prueba | Fargate se sigue practicando en la cuenta. No se probó con una imagen ejecutable real |
| S3 Control no alcanza al emulador (lo documenta AWS) | Falla el control de Block Public Access de la cuenta y **Terraform se cuelga al crear `aws_s3_bucket`** |
| Cost Explorer no está implementado y no hay factura | Nada de costos ni FinOps |
| Route 53 responde por su API, no por el DNS del sistema | El dominio no resuelve en el navegador |
| La condición `aws:RequestedRegion` niega también en la región permitida | La política de bloqueo de regiones no se puede practicar |
| Falta la política administrada `SecurityAudit`; el credential report no lista usuarios nuevos | El rol de auditoría del módulo 16 se prueba con `ViewOnlyAccess` |
| Los security groups no filtran el tráfico hacia los puertos locales | Se audita la regla, no su efecto |

No se evaluó: que GuardDuty o Security Hub generen hallazgos, OIDC desde GitHub Actions,
`aws ssm start-session` interactivo, Lightsail y Prisma contra el motor de RDS.

## Una advertencia sobre IAM

En estas pruebas una política de bucket con `Deny` bloqueó la lectura, incluso al usuario del
emulador. La guía oficial dice lo contrario: que no evalúa políticas de bucket y que nunca niega
una petición firmada con su propia llave. El código cambia a diario y la documentación no siempre
va al paso.

La conclusión práctica es la de AWS: el emulador sirve para **aprender** cómo se escribe y se
prueba una política, no para **demostrar** que una política es segura.

## Qué partes del curso cubre

De los 76 labs del curso, 27 no tocan AWS (Linux, Docker local, código, documentos). Las 49
lecciones restantes están clasificadas en `content/emulador.yml`:

| Cobertura | Lecciones | Cuáles |
|---|---|---|
| Emulador: completo | 13 | IAM (m02-l04, m11-l02), VPC y security groups (m03-l01 a l03), Lambda con URL (m04-l04), S3 prefirmado (m05-l03), SPA en CloudFront (m06-l03), alarmas (m10-l02), Parameter Store (m11-l03), llave filtrada (m13-l02), SQS (m14-l02), rol de auditoría (m16-l02) |
| Emulador: parcial | 23 | Presupuesto (m02-l03), perfiles (m02-l05), Session Manager (m03-l04), instancia (m04-l01), RDS con rol de aplicación (m05-l02), restauración (m05-l04), DNS y certificado (m06-l01, l02), ALB (m06-l04), ECR (m07-l04), integración en CI (m08-l01), despliegue de SPA (m08-l04), Terraform sin buckets (m09-l01 a l05), logs (m10-l01), cifrado, detección y superficie (m11-l04 a l06), game day (m13-l03), cuenta sembrada (m16-l03) |
| Requiere cuenta real | 13 | Blindaje de cuenta (m02-l02), Lightsail (m04-l02), Fargate (m04-l03), hoja de costos (m04-l05), Compose en servidor (m07-l03), OIDC y despliegues (m08-l02, l03, l05), monitoreo externo (m10-l03), costos (m10-l05), carga (m14-l03), organización (m14-l04), caso A completo (m15-l01) |

Cada lab local se ejecutó entero contra el emulador. "Parcial" significa que el lab local cubre la
configuración, pero el efecto real (una máquina, un dominio, una factura) solo se ve en la cuenta.

Por módulo:

| Módulo | Con emulador | Sigue exigiendo cuenta real |
|---|---|---|
| 2 Cuenta, IAM y costos | Roles, políticas, simulación, presupuesto | MFA de root, Identity Center, Cost Explorer |
| 3 VPC | Construcción, auditoría de reglas, instancia en Session Manager | Conectividad real |
| 4 Cómputo | Lanzar instancias, Lambda con URL | Lo que corre dentro de una máquina, Fargate, Lightsail |
| 5 Datos | S3 entero; RDS con roles, TLS y restauración de snapshot | `pg_dump`, migraciones avanzadas |
| 6 Entrega | CloudFront con S3, ALB hacia Lambda, zona y certificado como recursos | Dominio real y validación de certificado |
| 7 Docker | Repositorio de ECR, subida de imagen, inmutabilidad | Correr la imagen en un servidor |
| 8 CI/CD | Pruebas de integración y despliegue de SPA contra el emulador en el pipeline | OIDC y despliegue del backend |
| 9 Terraform | State remoto, red, IAM, instancia | Cualquier configuración con buckets de S3 |
| 10 Observabilidad | Logs, retención, alarmas que disparan | Monitoreo externo, costos |
| 11 Seguridad en AWS | Mínimo privilegio, secretos, KMS, trail | Detecciones reales; toda comprobación definitiva |
| 13 Resiliencia | Contención de incidentes, restauración de snapshot | Restauración lógica, tiempos reales |
| 14 Escalar | Colas y workers | Auto scaling, carga, organización |
| 16 Consultoría | Campo de práctica para auditar | La auditoría de un cliente |

## Dónde está el valor real

Los labs del curso ya cuestan casi cero en una cuenta real si se destruyen. El emulador no ahorra
dinero: quita fricción y riesgo.

1. **Empezar sin cuenta ni tarjeta.** Los módulos 2 a 6 tienen práctica real desde el primer día.
2. **Equivocarse sin consecuencias.** IAM es el tema donde un error en una cuenta real te deja
   fuera o expone datos. Aquí se reinicia el proceso y listo.
3. **Un campo de práctica para auditar.** Nadie debería crear a propósito una cuenta real mal
   configurada. En el emulador se puede sembrar una, auditarla con el kit, corregirla y volver a medir.
4. **Simulacros repetibles.** Restaurar un snapshot o contener una llave filtrada se puede ensayar
   diez veces en una tarde.
5. **Pruebas de integración en CI.** Probar S3, SQS y Parameter Store en el pipeline sin llaves ni
   cuenta es una práctica de DevOps que el curso hoy no enseña.
6. **Sustituir MinIO en desarrollo** por el mismo emulador que usa el resto del equipo.

## Riesgos

- **Falsa confianza.** Que algo funcione en el emulador no prueba que funcione o sea seguro en AWS.
  Cada lab local debe cerrar con "ahora verifícalo en tu cuenta".
- **Cambia a diario.** Hay que fijar una versión en el curso y volver a medir con frecuencia.
- **Ejecuta código sin aislar.** Los labs de Lambda deben usar solo código del curso.
- **Los puertos de recursos no piden firma.** La base y el balanceador quedan protegidos solo por
  estar en `127.0.0.1`: el emulador no se expone nunca a la red.
- **Telemetría activada por defecto.** Los scripts del curso deben arrancarlo con `--telemetry off`.

## Pendiente

| Qué | Cómo se resuelve |
|---|---|
| Probar `docker push` y una task de ECS con una imagen real | Requiere un entorno con Docker |
| Probar Prisma contra el motor de RDS | Sin decidir: el curso recomienda un PostgreSQL real para migraciones |
| EventBridge y Scheduler | No entraron en la compilación medida |
