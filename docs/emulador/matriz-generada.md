# Matriz generada: comandos del curso contra AWS Emulator

Archivo generado por `scripts/emulador/matriz.py`. No lo edites a mano.

## Totales

| Resultado | Comandos |
|---|---|
| Funciona | 122 |
| Responde; falta crear el recurso | 91 |
| Responde; falta un archivo o perfil local | 18 |
| La instancia de ejemplo no está en Session Manager | 3 |
| No implementado | 5 |
| Otro error | 9 |
| Error de cliente | 2 |
| Solo cliente (sin API) | 4 |
| **Total** | **254** |

## Por lección (ejercicios de terminal)

| Lección | Comandos `aws` | Funcionan | Piden recurso o archivo | No disponibles |
|---|---|---|---|---|
| m00-l01 | 2 | 1 | 0 | 0 |
| m00-l03 | 4 | 4 | 0 | 0 |
| m00-l04 | 2 | 2 | 0 | 0 |
| m02-l01 | 4 | 4 | 0 | 0 |
| m02-l02 | 5 | 3 | 2 | 0 |
| m02-l03 | 6 | 2 | 3 | 1 |
| m02-l04 | 6 | 2 | 4 | 0 |
| m02-l05 | 6 | 1 | 2 | 0 |
| m03-l01 | 5 | 3 | 2 | 0 |
| m03-l02 | 5 | 3 | 2 | 0 |
| m03-l03 | 5 | 3 | 2 | 0 |
| m03-l04 | 4 | 2 | 0 | 2 |
| m04-l01 | 6 | 3 | 3 | 0 |
| m04-l02 | 5 | 5 | 0 | 0 |
| m04-l03 | 5 | 0 | 5 | 0 |
| m04-l04 | 4 | 0 | 4 | 0 |
| m04-l05 | 6 | 5 | 0 | 1 |
| m05-l01 | 2 | 2 | 0 | 0 |
| m05-l02 | 4 | 0 | 4 | 0 |
| m05-l03 | 5 | 4 | 1 | 0 |
| m05-l04 | 5 | 0 | 5 | 0 |
| m05-l05 | 1 | 0 | 1 | 0 |
| m06-l01 | 3 | 1 | 2 | 0 |
| m06-l02 | 3 | 2 | 1 | 0 |
| m06-l03 | 4 | 0 | 4 | 0 |
| m06-l04 | 5 | 1 | 4 | 0 |
| m07-l04 | 4 | 1 | 2 | 1 |
| m08-l02 | 5 | 2 | 3 | 0 |
| m08-l03 | 4 | 1 | 2 | 1 |
| m08-l04 | 4 | 0 | 4 | 0 |
| m08-l05 | 1 | 0 | 1 | 0 |
| m09-l02 | 3 | 3 | 0 | 0 |
| m09-l04 | 1 | 1 | 0 | 0 |
| m10-l01 | 4 | 1 | 3 | 0 |
| m10-l02 | 5 | 4 | 0 | 1 |
| m10-l03 | 3 | 2 | 1 | 0 |
| m10-l04 | 3 | 1 | 1 | 1 |
| m10-l05 | 5 | 3 | 1 | 1 |
| m11-l01 | 5 | 5 | 0 | 0 |
| m11-l02 | 5 | 3 | 2 | 0 |
| m11-l03 | 4 | 1 | 2 | 1 |
| m11-l04 | 6 | 4 | 2 | 0 |
| m11-l05 | 6 | 3 | 2 | 1 |
| m11-l06 | 6 | 4 | 1 | 1 |
| m12-l04 | 1 | 1 | 0 | 0 |
| m13-l01 | 4 | 2 | 2 | 0 |
| m13-l02 | 6 | 1 | 5 | 0 |
| m13-l03 | 2 | 0 | 2 | 0 |
| m14-l01 | 3 | 2 | 0 | 1 |
| m14-l02 | 5 | 1 | 1 | 3 |
| m14-l03 | 4 | 1 | 3 | 0 |
| m14-l04 | 4 | 2 | 1 | 1 |
| m15-l03 | 3 | 0 | 3 | 0 |
| m16-l02 | 6 | 0 | 6 | 0 |
| m16-l03 | 1 | 0 | 1 | 0 |
| m16-l04 | 3 | 0 | 3 | 0 |

## Comandos que no funcionan y por qué

| Origen | Comando | Motivo |
|---|---|---|
| m02-l03 | `aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONT…` | (NotImplemented) when calling the GetCostAndUsage operation: operation GetCostAndUsage is scaffolded but not i |
| m03-l04 | `aws ssm start-session --target i-0a1b2c3d4e5f60051` | (TargetNotConnected) when calling the StartSession operation: i-0a1b2c3d4e5f60051 is not connected. |
| m03-l04 | `aws ssm start-session --target i-0a1b2c3d4e5f60051 --document-name AWS-StartPortForwarding…` | (TargetNotConnected) when calling the StartSession operation: i-0a1b2c3d4e5f60051 is not connected. |
| m04-l05 | `aws ce get-cost-and-usage --time-period Start=2026-10-01,End=2026-11-01 --granularity MONT…` | (NotImplemented) when calling the GetCostAndUsage operation: operation GetCostAndUsage is scaffolded but not i |
| m07-l04 | `aws ecr get-login-password --region us-east-1 \| docker login --username AWS --password-st…` | login attempt to https://123456789012.dkr.ecr.us-east-1.amazonaws.com/v2/ failed with status: 400 Bad Request: |
| m08-l03 | `aws ssm send-command --document-name acme-deploy-api --targets Key=tag:Role,Values=api --p…` | (InvalidDocument) when calling the SendCommand operation: |
| m10-l02 | `aws sns subscribe --topic-arn arn:aws:sns:us-east-1:123456789012:acme-prod-alertas --proto…` | (InvalidClientTokenId) when calling the Subscribe operation: No account found for the given parameters |
| m10-l04 | `aws ssm start-session --target i-0abc123def4567890` | (TargetNotConnected) when calling the StartSession operation: i-0abc123def4567890 is not connected. |
| m10-l05 | `aws ce get-cost-and-usage --time-period Start=2026-10-01,End=2026-11-01 --granularity MONT…` | (NotImplemented) when calling the GetCostAndUsage operation: operation GetCostAndUsage is scaffolded but not i |
| m11-l03 | `aws ecs describe-task-definition --task-definition acme-api --query "taskDefinition.contai…` | (ClientException) when calling the DescribeTaskDefinition operation: Unable to describe task definition. |
| m11-l05 | `aws securityhub get-findings --filters '{"SeverityLabel":[{"Value":"CRITICAL","Comparison"…` | (InvalidAccessException) when calling the GetFindings operation: Account 000000000000 is not subscribed to AWS |
| m11-l06 | `aws s3control get-public-access-block --account-id 123456789012` | aws: [ERROR]: Could not connect to the endpoint URL: "https://123456789012.127.0.0.1:9297/v20180820/configurat |
| m14-l01 | `aws ce get-cost-and-usage --time-period Start=2026-10-01,End=2026-11-01 --granularity MONT…` | (NotImplemented) when calling the GetCostAndUsage operation: operation GetCostAndUsage is scaffolded but not i |
| m14-l02 | `aws sqs get-queue-attributes --queue-url https://sqs.us-east-1.amazonaws.com/123456789012/…` | (InvalidAddress) when calling the GetQueueAttributes operation: The address https://sqs.us-east-1.amazonaws.co |
| m14-l02 | `aws sqs send-message --queue-url https://sqs.us-east-1.amazonaws.com/123456789012/acme-pro…` | (InvalidAddress) when calling the SendMessage operation: The address https://sqs.us-east-1.amazonaws.com/ is n |
| m14-l02 | `aws sqs receive-message --queue-url https://sqs.us-east-1.amazonaws.com/123456789012/acme-…` | (InvalidAddress) when calling the ReceiveMessage operation: The address https://sqs.us-east-1.amazonaws.com/ i |
| m14-l04 | `aws organizations create-account --email aws+acme-prod@ejemplo.com --account-name acme-pro…` | (NotImplemented) when calling the CreateAccount operation: operation CreateAccount is scaffolded but not imple |
| data-s3 | `aws s3control get-public-access-block --account-id 123456789012` | aws: [ERROR]: Could not connect to the endpoint URL: "https://123456789012.127.0.0.1:9297/v20180820/configurat |
| cost-size | `aws compute-optimizer get-ec2-instance-recommendations` | (OptInRequiredException) when calling the GetEC2InstanceRecommendations operation: The account is not opted in |

## Kit de auditoría

| Control | Resultado |
|---|---|
| iam-root | Funciona |
| iam-humans | Funciona |
| iam-keys | Responde; falta crear el recurso |
| iam-admin | Funciona |
| iam-oidc | Funciona |
| iam-analyzer | Funciona |
| net-ssh | Funciona |
| net-db | Funciona |
| net-sgref | Funciona |
| net-ssm | Funciona |
| data-backup | Funciona |
| data-s3 | Error de cliente |
| data-encrypt | Funciona |
| data-version | Responde; falta crear el recurso |
| comp-imds | Funciona |
| comp-patch | Funciona |
| comp-role | Responde; falta crear el recurso |
| sec-store | Funciona |
| obs-trail | Funciona |
| obs-alarms | Funciona |
| obs-guard | Funciona |
| obs-logs | Funciona |
| cost-budget | Responde; falta crear el recurso |
| cost-waste | Funciona |
| cost-tags | Funciona |
| cost-size | Otro error |

## Escenarios de punta a punta (`labs/emulador/verificar.sh`)

Resultado: `PASS=173 FAIL=0 LIMIT=11 FIXED=0`


### Identidad (STS)

- **Funciona:** sts get-caller-identity devuelve una cuenta

### S3: bucket privado, objetos, versiones, ciclo de vida y URL prefirmada

- **Funciona:** s3 mb
- **Funciona:** s3 cp (subida)
- **Funciona:** s3 ls lista el objeto
- **Funciona:** put-public-access-block
- **Funciona:** get-public-access-block lo refleja
- **Funciona:** put-bucket-versioning
- **Funciona:** get-bucket-versioning = Enabled
- **Funciona:** segunda versión del objeto
- **Funciona:** list-object-versions muestra 2 versiones
- **Funciona:** put-bucket-lifecycle-configuration
- **Funciona:** put-bucket-policy (forzar TLS)
- **Funciona:** get-bucket-policy la devuelve
- **Funciona:** put-bucket-encryption
- **Funciona:** descarga por URL prefirmada con curl
- **Funciona:** objeto sin firma es rechazado
- **Funciona:** s3 sync con --delete
- **Límite:** s3control (Block Public Access de la cuenta) con endpoint por IP

### SSM Parameter Store y Secrets Manager

- **Funciona:** ssm put-parameter SecureString
- **Funciona:** ssm get-parameter --with-decryption
- **Funciona:** ssm get-parameter sin descifrar no muestra el valor
- **Funciona:** ssm put-parameter String
- **Funciona:** ssm get-parameters-by-path
- **Funciona:** ssm describe-parameters
- **Funciona:** secretsmanager create-secret
- **Funciona:** secretsmanager get-secret-value
- **Funciona:** secretsmanager put-secret-value (rotación manual)
- **Funciona:** la versión actual cambió

### KMS

- **Funciona:** kms create-key
- **Funciona:** kms create-alias
- **Funciona:** kms encrypt
- **Funciona:** kms decrypt devuelve el texto
- **Funciona:** kms enable-key-rotation

### SQS y SNS

- **Funciona:** sqs create-queue con DLQ
- **Funciona:** sqs send-message
- **Funciona:** sqs receive-message entrega el mensaje
- **Funciona:** tras 3 recepciones el mensaje pasa a la DLQ
- **Funciona:** sns create-topic
- **Funciona:** sns subscribe (correo)

### Red: VPC, subnets, rutas y security groups

- **Funciona:** ec2 create-vpc
- **Funciona:** ec2 create-subnet
- **Funciona:** ec2 create-internet-gateway
- **Funciona:** ec2 attach-internet-gateway
- **Funciona:** ec2 create-route 0.0.0.0/0 al igw
- **Funciona:** ec2 associate-route-table
- **Funciona:** describe-route-tables muestra la ruta
- **Funciona:** ec2 create-security-group x2
- **Funciona:** sg web: 443 desde internet
- **Funciona:** sg web: 22 desde internet (mala práctica a propósito)
- **Funciona:** sg db: 5432 solo desde sg web
- **Funciona:** auditoría: el filtro encuentra el SG con 22 abierto
- **Funciona:** auditoría: el filtro NO devuelve el SG de la base
- **Funciona:** revoke-security-group-ingress (corregir)
- **Funciona:** create-vpc-endpoint gateway S3
- **Funciona:** ec2 create-nat-gateway
- **Funciona:** describe-nat-gateways lo lista

### Cómputo: EC2

- **Funciona:** describe-images devuelve una AMI de Amazon Linux
- **Funciona:** ec2 run-instances
- **Funciona:** describe-instances muestra tipo y estado
- **Funciona:** auditoría IMDS: HttpTokens=optional visible
- **Funciona:** modify-instance-metadata-options a required
- **Funciona:** sin perfil de instancia, la máquina no aparece en Session Manager (fiel a AWS)
- **Funciona:** ec2 stop-instances
- **Funciona:** auditoría: volumen huérfano detectado

### IAM: se crean roles y políticas, ¿se hacen cumplir?

- **Funciona:** iam create-role
- **Funciona:** iam create-policy
- **Funciona:** iam attach-role-policy
- **Funciona:** list-attached-role-policies
- **Funciona:** iam create-instance-profile
- **Funciona:** iam create-user
- **Funciona:** iam attach-user-policy AdministratorAccess
- **Funciona:** auditoría: quién tiene AdministratorAccess
- **Funciona:** iam create-access-key
- **Funciona:** auditoría: list-access-keys
- **Funciona:** iam generate-credential-report
- **Límite:** el credential report incluye a los usuarios creados
- **Funciona:** iam get-account-summary
- **Funciona:** ENFORCEMENT: usuario sin políticas recibe AccessDenied
- **Funciona:** simulate-principal-policy devuelve explicitDeny
- **Funciona:** iam put-user-policy (mínimo privilegio)
- **Funciona:** mínimo privilegio: lee docs/a.txt
- **Funciona:** mínimo privilegio: NO lee privado/b.txt
- **Funciona:** mínimo privilegio: NO lista el bucket
- **Funciona:** mínimo privilegio: NO escribe
- **Funciona:** mínimo privilegio: lee /acme/prod/*
- **Funciona:** mínimo privilegio: NO lee /acme/staging/*
- **Funciona:** rol de auditoría con ExternalId
- **Funciona:** adjuntar ViewOnlyAccess al rol
- **Límite:** la política administrada SecurityAudit existe
- **Funciona:** assume-role SIN ExternalId es rechazado
- **Funciona:** assume-role de un usuario fuera del trust es rechazado
- **Funciona:** assume-role CON ExternalId entrega credenciales temporales
- **Funciona:** rol de solo lectura: describe security groups
- **Funciona:** rol de solo lectura: NO lee objetos de S3
- **Funciona:** rol de solo lectura: NO lee SecureString
- **Funciona:** rol de solo lectura: NO borra
- **Funciona:** put-user-permissions-boundary
- **Funciona:** permission boundary: admin limitado NO lista usuarios
- **Funciona:** permission boundary: sí usa S3
- **Límite:** condición aws:RequestedRegion: permite en la región autorizada
- **Funciona:** bucket policy con Deny bloquea incluso al administrador
- **Funciona:** accessanalyzer validate-policy detecta comodines
- **Funciona:** accessanalyzer create-analyzer

### Datos: RDS con un PostgreSQL emulado en un puerto local

- **Funciona:** rds create-db-subnet-group
- **Funciona:** rds create-db-instance (pública y sin cifrar, a propósito)
- **Funciona:** auditoría: PubliclyAccessible=true visible
- **Funciona:** auditoría: BackupRetentionPeriod=0 visible
- **Funciona:** auditoría: StorageEncrypted=false visible
- **Funciona:** rds modify-db-instance (corregir)
- **Funciona:** psql se conecta al endpoint de RDS
- **Funciona:** el usuario maestro NO es superusuario, como en RDS
- **Funciona:** rol de aplicación: puede insertar
- **Funciona:** rol de aplicación: NO puede borrar (permiso denegado)
- **Funciona:** contraseña incorrecta es rechazada
- **Funciona:** la conexión sin TLS es rechazada
- **Límite:** pg_dump funciona contra la base emulada
- **Límite:** CREATE INDEX CONCURRENTLY (migraciones sin bloqueo)
- **Funciona:** rds create-db-snapshot
- **Funciona:** rds restore-db-instance-from-db-snapshot
- **Funciona:** simulacro de restauración: la copia restaurada conserva las 3 filas borradas

### Observabilidad: CloudWatch y Logs

- **Funciona:** logs create-log-group
- **Funciona:** logs put-retention-policy 30 días
- **Funciona:** auditoría: retención visible
- **Funciona:** logs create-log-stream
- **Funciona:** logs put-log-events
- **Funciona:** logs filter-log-events encuentra el evento
- **Funciona:** cloudwatch put-metric-alarm
- **Funciona:** auditoría: describe-alarms
- **Funciona:** cloudwatch put-metric-data
- **Funciona:** cloudwatch get-metric-statistics devuelve el dato
- **Funciona:** la alarma pasa a ALARM cuando la métrica supera el umbral

### Detección: CloudTrail, GuardDuty, Security Hub

- **Funciona:** s3 mb para el trail
- **Funciona:** cloudtrail rechaza un bucket sin la política correcta (fiel a AWS)
- **Funciona:** política de bucket para CloudTrail
- **Funciona:** cloudtrail create-trail multi-región
- **Funciona:** cloudtrail start-logging
- **Funciona:** auditoría: describe-trails
- **Funciona:** cloudtrail lookup-events registra lo que hicimos
- **Funciona:** guardduty create-detector
- **Funciona:** auditoría: guardduty list-detectors
- **Funciona:** securityhub enable-security-hub

### Entrega: Route 53, ACM, CloudFront, ALB

- **Funciona:** route53 create-hosted-zone
- **Funciona:** route53 change-resource-record-sets
- **Funciona:** list-resource-record-sets muestra el registro
- **Funciona:** route53 test-dns-answer responde con el registro
- **Límite:** el registro de Route 53 resuelve por el DNS del sistema
- **Funciona:** acm request-certificate
- **Funciona:** acm describe-certificate da el registro de validación
- **Funciona:** elbv2 create-load-balancer
- **Funciona:** elbv2 create-target-group
- **Funciona:** elbv2 create-listener
- **Funciona:** cloudfront create-distribution
- **Funciona:** cloudfront create-invalidation
- **Funciona:** política de bucket para Origin Access Control
- **Funciona:** CloudFront sirve el index.html del bucket privado por HTTPS
- **Funciona:** CloudFront redirige HTTP a HTTPS

### Contenedores: ECR y ECS

- **Funciona:** ecr create-repository inmutable y con escaneo
- **Funciona:** ecr put-lifecycle-policy
- **Funciona:** ecr get-login-password devuelve un token
- **Funciona:** el registro ECR responde a la API de Docker (GET /v2/)
- **Funciona:** el registro ECR rechaza peticiones sin token
- **Funciona:** ecs create-cluster
- **Funciona:** ecs rechaza Fargate sin rol de ejecución (fiel a AWS)
- **Funciona:** ecs register-task-definition
- **Funciona:** ecs create-service
- **Límite:** ECS llega a tener tareas en ejecución (medido justo al crear el servicio)

### Costos

- **Funciona:** budgets create-budget
- **Funciona:** auditoría: budgets describe-budgets
- **Límite:** Cost Explorer get-cost-and-usage

### Lambda

- **Funciona:** lambda rechaza un rol que no confía en Lambda (fiel a AWS)
- **Funciona:** lambda create-function
- **Funciona:** lambda invoke ejecuta el código
- **Funciona:** lambda create-function-url-config
- **Funciona:** la URL de la función responde 403 sin permisos (fiel a AWS)
- **Funciona:** la URL de la función responde 200 con los dos permisos
- **Funciona:** lambda create-function con Node.js
- **Funciona:** lambda invoke ejecuta código Node.js

### Balanceador que enruta de verdad

- **Funciona:** elbv2 register-targets (Lambda)
- **Funciona:** elbv2 create-listener hacia la función
- **Funciona:** una petición al balanceador llega a la función

### Máquina con perfil de instancia y Session Manager

- **Funciona:** con perfil de instancia, la máquina aparece Online en Session Manager
- **Funciona:** ssm send-command ejecuta y devuelve salida
- **Límite:** la máquina es un sistema real (tiene Docker o se le puede instalar)
- **Límite:** la IP pública de la instancia acepta conexiones (SSH, HTTP)
