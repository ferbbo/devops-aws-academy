// Datos de las herramientas: la escalera de infraestructura y los controles de auditoría.
// Precios aproximados, us-east-1, USD al mes. Verifica en la calculadora de AWS antes de cotizar.
const STAGES = [
  {
    n: 0,
    name: 'Un servidor',
    cost: '5–10',
    what: ['Una instancia Lightsail o VPS con Docker Compose', 'App, PostgreSQL y Caddy en la misma máquina', 'pg_dump diario a S3'],
    risk: 'Si la máquina muere, hay caída de horas y pierdes lo ocurrido desde el último respaldo.',
    up: 'Tienes usuarios reales, o necesitas desplegar sin entrar por SSH.',
    study: ['m01', 'm04', 'm07'],
  },
  {
    n: 1,
    name: 'Servidor y borde administrado',
    cost: '15–25',
    what: ['EC2 t4g.small con Docker Compose (API y PostgreSQL)', 'Frontends en S3 y CloudFront', 'Acceso por SSM, secretos en Parameter Store', 'Despliegue automático con GitHub Actions y OIDC'],
    risk: 'La base de datos sigue en tu instancia: tú respondes por respaldos, parches y recuperación.',
    up: 'Hay clientes que pagan, o los datos ya no se pueden reconstruir a mano.',
    study: ['m02', 'm03', 'm06', 'm08'],
  },
  {
    n: 2,
    name: 'Base de datos administrada',
    cost: '35–60',
    what: ['RDS PostgreSQL db.t4g.micro con respaldos y recuperación a un punto en el tiempo', 'EC2 solo para la aplicación', 'Alarmas de CloudWatch', 'Toda la infraestructura en Terraform', 'Staging que se apaga cuando no se usa'],
    risk: 'Una sola instancia de aplicación y una sola zona: una falla de zona o un mal despliegue te deja fuera unos minutos.',
    up: 'Un minuto de caída cuesta dinero, o la instancia pasa de 60 % de CPU de forma sostenida.',
    study: ['m05', 'm09', 'm10', 'm11'],
  },
  {
    n: 3,
    name: 'Alta disponibilidad',
    cost: '90–160',
    what: ['ECS Fargate con dos o más tareas en dos zonas', 'Balanceador ALB', 'RDS Multi-AZ', 'Colas SQS y workers', 'Auto scaling y WAF'],
    risk: 'Más piezas que operar y que pueden fallar por configuración. Sin observabilidad, es peor que la etapa 2.',
    up: 'Varios equipos despliegan a la vez, o necesitas aislar cuentas y regiones por contrato.',
    study: ['m12', 'm13', 'm14'],
  },
  {
    n: 4,
    name: 'Plataforma',
    cost: '300+',
    what: ['Varias cuentas con AWS Organizations', 'Réplicas de lectura y caché', 'Despliegues blue/green', 'Varios servicios independientes', 'Kubernetes solo si hay equipo que lo opere'],
    risk: 'El costo fijo y la complejidad solo se justifican con ingresos y equipo.',
    up: 'Aquí ya no se sube por etapas: se optimiza por servicio.',
    study: ['m14'],
  },
];

const SEVERITY = {
  critica: { label: 'Crítica', weight: 8, days: 30 },
  alta: { label: 'Alta', weight: 5, days: 30 },
  media: { label: 'Media', weight: 3, days: 60 },
  baja: { label: 'Baja', weight: 1, days: 90 },
};

const AUDIT = [
  {
    id: 'iam',
    name: 'Identidad y acceso',
    controls: [
      { id: 'iam-root', sev: 'critica', text: 'El usuario root tiene MFA y no tiene access keys.', cmd: 'aws iam get-account-summary --query "SummaryMap.[AccountMFAEnabled,AccountAccessKeysPresent]"', rec: 'Activar MFA en root, eliminar sus access keys y dejar de usarlo para el trabajo diario.', lesson: 'm02-l02' },
      { id: 'iam-humans', sev: 'alta', text: 'Las personas entran con IAM Identity Center o usuarios con MFA, sin llaves de larga vida en sus equipos.', cmd: 'aws iam generate-credential-report && aws iam get-credential-report --query Content --output text | base64 -d', rec: 'Migrar el acceso humano a IAM Identity Center con credenciales temporales y MFA obligatorio.', lesson: 'm02-l02' },
      { id: 'iam-keys', sev: 'alta', text: 'No hay access keys con más de 90 días ni sin uso.', cmd: 'aws iam list-access-keys --user-name NOMBRE --query "AccessKeyMetadata[].[AccessKeyId,CreateDate,Status]"', rec: 'Desactivar y eliminar las llaves sin uso; reemplazar las restantes por roles.', lesson: 'm11-l02' },
      { id: 'iam-admin', sev: 'alta', text: 'Instancias, tareas y pipeline no usan AdministratorAccess.', cmd: 'aws iam list-entities-for-policy --policy-arn arn:aws:iam::aws:policy/AdministratorAccess', rec: 'Crear un rol por carga de trabajo con solo las acciones y recursos que usa.', lesson: 'm11-l02' },
      { id: 'iam-oidc', sev: 'alta', text: 'El pipeline entra a AWS con OIDC y la trust policy está limitada al repositorio y a la rama o entorno.', cmd: 'aws iam list-open-id-connect-providers', rec: 'Reemplazar las llaves guardadas en GitHub por un rol asumido con OIDC y restringir la condición sub.', lesson: 'm08-l02' },
      { id: 'iam-analyzer', sev: 'media', text: 'IAM Access Analyzer está activo y sin hallazgos de acceso externo abiertos.', cmd: 'aws accessanalyzer list-analyzers --query "analyzers[].[name,status]"', rec: 'Activar Access Analyzer en la región principal y resolver o archivar cada hallazgo con justificación.', lesson: 'm11-l02' },
    ],
  },
  {
    id: 'net',
    name: 'Red',
    controls: [
      { id: 'net-ssh', sev: 'critica', text: 'Ningún security group expone SSH (22) o RDP (3389) a 0.0.0.0/0.', cmd: 'aws ec2 describe-security-groups --filters Name=ip-permission.cidr,Values=0.0.0.0/0 Name=ip-permission.from-port,Values=22 --query "SecurityGroups[].[GroupId,GroupName]"', rec: 'Cerrar el puerto y administrar las instancias con SSM Session Manager.', lesson: 'm03-l02' },
      { id: 'net-db', sev: 'critica', text: 'La base de datos no es alcanzable desde internet.', cmd: 'aws rds describe-db-instances --query "DBInstances[].[DBInstanceIdentifier,PubliclyAccessible]"', rec: 'Desactivar el acceso público y permitir el puerto solo desde el security group de la aplicación.', lesson: 'm05-l02' },
      { id: 'net-tls', sev: 'alta', text: 'Todo el tráfico público usa HTTPS, con redirección desde HTTP y HSTS.', cmd: 'curl -sI http://api.ejemplo.com | head -5', rec: 'Forzar la redirección a HTTPS y agregar la cabecera Strict-Transport-Security.', lesson: 'm01-l03' },
      { id: 'net-sgref', sev: 'media', text: 'Las reglas internas referencian security groups, no rangos amplios de IP.', cmd: 'aws ec2 describe-security-groups --query "SecurityGroups[].[GroupName,IpPermissions[].IpRanges[].CidrIp]"', rec: 'Reescribir las reglas internas para que apunten al security group de origen.', lesson: 'm03-l02' },
      { id: 'net-ssm', sev: 'media', text: 'El acceso administrativo es por SSM Session Manager, sin bastión ni SSH público.', cmd: 'aws ssm describe-instance-information --query "InstanceInformationList[].[InstanceId,PingStatus]"', rec: 'Instalar el agente SSM, dar el rol necesario a las instancias y retirar las llaves SSH.', lesson: 'm03-l04' },
    ],
  },
  {
    id: 'data',
    name: 'Datos',
    controls: [
      { id: 'data-backup', sev: 'critica', text: 'La base de datos tiene respaldos automáticos con retención de 7 días o más.', cmd: 'aws rds describe-db-instances --query "DBInstances[].[DBInstanceIdentifier,BackupRetentionPeriod]"', rec: 'Activar respaldos automáticos con 7 días o más de retención, o un pg_dump diario cifrado a S3.', lesson: 'm05-l04' },
      { id: 'data-restore', sev: 'critica', text: 'Se probó una restauración completa en los últimos 90 días y quedó documentada.', cmd: '', rec: 'Hacer un simulacro de restauración cronometrado y repetirlo cada trimestre.', lesson: 'm13-l03' },
      { id: 'data-s3', sev: 'critica', text: 'Block Public Access está activo en la cuenta y ningún bucket con datos es público.', cmd: 'aws s3control get-public-access-block --account-id 123456789012', rec: 'Activar Block Public Access a nivel de cuenta y servir archivos con URLs prefirmadas o CloudFront.', lesson: 'm11-l06' },
      { id: 'data-encrypt', sev: 'alta', text: 'El almacenamiento está cifrado en reposo (RDS, EBS, S3).', cmd: 'aws rds describe-db-instances --query "DBInstances[].[DBInstanceIdentifier,StorageEncrypted]"', rec: 'Activar cifrado por defecto en EBS y migrar la base no cifrada con snapshot cifrado.', lesson: 'm11-l04' },
      { id: 'data-role', sev: 'alta', text: 'La aplicación se conecta con un rol de base de datos sin superusuario y con TLS.', cmd: 'psql -c "select rolname, rolsuper from pg_roles where rolcanlogin"', rec: 'Crear un rol de aplicación con permisos mínimos y exigir TLS en la conexión.', lesson: 'm05-l02' },
      { id: 'data-version', sev: 'baja', text: 'Los buckets con archivos de usuarios tienen versioning y reglas de ciclo de vida.', cmd: 'aws s3api get-bucket-versioning --bucket NOMBRE', rec: 'Activar versioning y una regla que expire las versiones antiguas.', lesson: 'm05-l03' },
    ],
  },
  {
    id: 'comp',
    name: 'Cómputo y contenedores',
    controls: [
      { id: 'comp-imds', sev: 'alta', text: 'Las instancias EC2 exigen IMDSv2.', cmd: 'aws ec2 describe-instances --query "Reservations[].Instances[].[InstanceId,MetadataOptions.HttpTokens]"', rec: 'Configurar HttpTokens en required en todas las instancias y en las plantillas de lanzamiento.', lesson: 'm11-l06' },
      { id: 'comp-patch', sev: 'alta', text: 'El sistema operativo y las imágenes base reciben parches de seguridad.', cmd: 'aws ssm describe-instance-patch-states --instance-ids i-0123456789abcdef0', rec: 'Activar actualizaciones automáticas de seguridad o Patch Manager, y reconstruir imágenes cada mes.', lesson: 'm11-l06' },
      { id: 'comp-nonroot', sev: 'media', text: 'Los contenedores corren como usuario no root y con límite de memoria.', cmd: "docker inspect --format '{{.Config.User}} {{.HostConfig.Memory}}' api", rec: 'Agregar USER al Dockerfile y límites de memoria en Compose o en la task definition.', lesson: 'm07-l01' },
      { id: 'comp-scan', sev: 'media', text: 'Las imágenes se escanean y no tienen vulnerabilidades críticas con parche disponible.', cmd: 'trivy image --severity HIGH,CRITICAL --ignore-unfixed acme-api:latest', rec: 'Escanear en el pipeline y fallar el build ante vulnerabilidades críticas con corrección disponible.', lesson: 'm07-l02' },
      { id: 'comp-role', sev: 'media', text: 'Cada instancia o tarea tiene su propio rol con permisos mínimos.', cmd: 'aws iam list-attached-role-policies --role-name NOMBRE', rec: 'Separar roles por servicio y limitar cada uno a sus recursos.', lesson: 'm04-l01' },
    ],
  },
  {
    id: 'sec',
    name: 'Secretos',
    controls: [
      { id: 'sec-git', sev: 'critica', text: 'No hay secretos en el repositorio ni en su historial.', cmd: 'gitleaks detect --redact', rec: 'Rotar de inmediato cada secreto encontrado; limpiar el historial no sustituye la rotación.', lesson: 'm12-l05' },
      { id: 'sec-store', sev: 'alta', text: 'Los secretos de producción viven en Parameter Store o Secrets Manager, no en la imagen ni en el repositorio.', cmd: 'aws ssm describe-parameters --query "Parameters[].[Name,Type]"', rec: 'Mover los secretos a Parameter Store como SecureString e inyectarlos al arrancar.', lesson: 'm11-l03' },
      { id: 'sec-rotate', sev: 'media', text: 'Hay un procedimiento de rotación y se rotó todo tras la última salida de un colaborador.', cmd: '', rec: 'Documentar la rotación de cada secreto y ejecutarla al menos una vez como prueba.', lesson: 'm11-l03' },
      { id: 'sec-env', sev: 'media', text: 'Staging y producción usan credenciales distintas.', cmd: '', rec: 'Emitir credenciales separadas por entorno, idealmente en cuentas separadas.', lesson: 'm09-l04' },
    ],
  },
  {
    id: 'app',
    name: 'Aplicación',
    controls: [
      { id: 'app-authz', sev: 'critica', text: 'Cada consulta filtra por el dueño o tenant del recurso; no se puede leer datos ajenos cambiando un id.', cmd: '', rec: 'Aplicar el filtro de tenant en la capa de acceso a datos y cubrirlo con pruebas automáticas.', lesson: 'm12-l01' },
      { id: 'app-validate', sev: 'alta', text: 'Toda entrada se valida con un esquema y no hay SQL armado por concatenación.', cmd: 'grep -rn "queryRawUnsafe\\|executeRawUnsafe" apps/', rec: 'Validar con zod o class-validator y usar consultas parametrizadas.', lesson: 'm12-l01' },
      { id: 'app-session', sev: 'alta', text: 'Las cookies de sesión llevan HttpOnly, Secure y SameSite; los tokens expiran.', cmd: 'curl -sI https://api.ejemplo.com/auth/login | grep -i set-cookie', rec: 'Configurar los atributos de cookie y una expiración corta con renovación.', lesson: 'm12-l02' },
      { id: 'app-webhook', sev: 'alta', text: 'Los webhooks verifican la firma sobre el cuerpo crudo y son idempotentes.', cmd: '', rec: 'Verificar la firma HMAC en tiempo constante y descartar eventos repetidos por id.', lesson: 'm12-l03' },
      { id: 'app-rate', sev: 'media', text: 'Hay rate limiting en login, endpoints públicos y llamadas a APIs de pago por uso.', cmd: '', rec: 'Agregar límites por IP y por cuenta, y un tope de gasto en el proveedor externo.', lesson: 'm12-l04' },
      { id: 'app-headers', sev: 'media', text: 'Hay cabeceras de seguridad y CORS con lista explícita de orígenes.', cmd: 'curl -sI https://app.ejemplo.com | grep -iE "strict-transport|content-security|x-content-type|access-control"', rec: 'Configurar helmet o una response headers policy y restringir CORS a los orígenes propios.', lesson: 'm12-l06' },
      { id: 'app-errors', sev: 'baja', text: 'Los errores en producción no muestran trazas ni versiones.', cmd: 'curl -s https://api.ejemplo.com/no-existe', rec: 'Devolver mensajes genéricos al cliente y dejar el detalle en los logs.', lesson: 'm12-l01' },
    ],
  },
  {
    id: 'ci',
    name: 'Pipeline y dependencias',
    controls: [
      { id: 'ci-protect', sev: 'alta', text: 'La rama principal exige pull request, revisión y checks en verde.', cmd: 'gh api repos/OWNER/REPO/branches/main/protection', rec: 'Activar la protección de rama con checks obligatorios.', lesson: 'm08-l01' },
      { id: 'ci-deps', sev: 'alta', text: 'Las dependencias usan lockfile, se auditan y se actualizan de forma automática.', cmd: 'pnpm audit --prod', rec: 'Instalar con lockfile congelado en CI y activar Dependabot o Renovate.', lesson: 'm12-l05' },
      { id: 'ci-actions', sev: 'media', text: 'Las actions de terceros están fijadas por SHA y cada workflow declara permisos mínimos.', cmd: 'grep -rn "uses:" .github/workflows/', rec: 'Fijar cada action a un commit y declarar el bloque permissions en todos los workflows.', lesson: 'm12-l05' },
      { id: 'ci-scan', sev: 'media', text: 'Secret scanning y push protection están activos en el repositorio.', cmd: '', rec: 'Activar ambas opciones en la configuración de seguridad del repositorio.', lesson: 'm12-l05' },
      { id: 'ci-iac', sev: 'media', text: 'La infraestructura está en código y cada cambio pasa por un plan revisado.', cmd: 'terraform plan -detailed-exitcode', rec: 'Importar los recursos existentes a Terraform y revisar el plan en cada pull request.', lesson: 'm09-l05' },
      { id: 'ci-rollback', sev: 'media', text: 'Existe un rollback probado que toma menos de 10 minutos.', cmd: '', rec: 'Etiquetar cada imagen con el SHA del commit y ensayar la vuelta a la versión anterior.', lesson: 'm08-l05' },
    ],
  },
  {
    id: 'obs',
    name: 'Observabilidad',
    controls: [
      { id: 'obs-trail', sev: 'alta', text: 'CloudTrail está activo en todas las regiones y guarda en un bucket protegido.', cmd: 'aws cloudtrail describe-trails --query "trailList[].[Name,IsMultiRegionTrail,S3BucketName]"', rec: 'Crear un trail multi-región hacia un bucket con versioning y acceso restringido.', lesson: 'm11-l05' },
      { id: 'obs-alarms', sev: 'alta', text: 'Hay alarmas de disponibilidad, CPU, memoria, disco y base de datos que avisan a una persona.', cmd: 'aws cloudwatch describe-alarms --query "MetricAlarms[].[AlarmName,StateValue]"', rec: 'Crear el conjunto mínimo de alarmas y enviar las notificaciones a un canal que alguien lea.', lesson: 'm10-l02' },
      { id: 'obs-guard', sev: 'media', text: 'GuardDuty está activo y sus hallazgos llegan a alguien.', cmd: 'aws guardduty list-detectors', rec: 'Activar GuardDuty y enrutar los hallazgos de severidad alta por correo.', lesson: 'm11-l05' },
      { id: 'obs-logs', sev: 'media', text: 'Los logs están centralizados, con retención definida y sin secretos ni datos personales.', cmd: 'aws logs describe-log-groups --query "logGroups[].[logGroupName,retentionInDays]"', rec: 'Enviar los logs a CloudWatch con retención de 30 a 90 días y enmascarar campos sensibles.', lesson: 'm10-l01' },
      { id: 'obs-uptime', sev: 'media', text: 'Hay monitoreo externo de disponibilidad y de expiración de certificados y dominios.', cmd: '', rec: 'Configurar un monitor externo sobre el endpoint de salud y una alerta de expiración.', lesson: 'm10-l03' },
    ],
  },
  {
    id: 'res',
    name: 'Resiliencia',
    controls: [
      { id: 'res-rpo', sev: 'media', text: 'El RPO y el RTO están acordados con el negocio y por escrito.', cmd: '', rec: 'Definir cuántos datos y cuánto tiempo de caída son tolerables, y ajustar los respaldos a eso.', lesson: 'm13-l01' },
      { id: 'res-runbook', sev: 'media', text: 'Hay un runbook de incidentes con contactos y pasos de contención.', cmd: '', rec: 'Escribir un runbook de una página por servicio y ensayarlo.', lesson: 'm10-l04' },
      { id: 'res-spof', sev: 'media', text: 'Los puntos únicos de falla están identificados y aceptados de forma explícita.', cmd: '', rec: 'Listar cada punto único de falla con su impacto y la decisión del dueño del negocio.', lesson: 'm14-l01' },
    ],
  },
  {
    id: 'cost',
    name: 'Costos',
    controls: [
      { id: 'cost-budget', sev: 'alta', text: 'Hay un presupuesto con alertas y detección de anomalías.', cmd: 'aws budgets describe-budgets --account-id 123456789012 --query "Budgets[].[BudgetName,BudgetLimit.Amount]"', rec: 'Crear un presupuesto mensual con alertas al 50, 80 y 100 %.', lesson: 'm02-l03' },
      { id: 'cost-waste', sev: 'media', text: 'No hay recursos huérfanos: volúmenes sin adjuntar, IPs sin usar, snapshots viejos, NAT ocioso.', cmd: 'aws ec2 describe-volumes --filters Name=status,Values=available --query "Volumes[].[VolumeId,Size]"', rec: 'Eliminar los recursos sin uso y programar una revisión mensual.', lesson: 'm10-l05' },
      { id: 'cost-tags', sev: 'baja', text: 'Los recursos están etiquetados por proyecto y entorno.', cmd: 'aws resourcegroupstaggingapi get-resources --query "ResourceTagMappingList[?!Tags].ResourceARN"', rec: 'Aplicar etiquetas por defecto desde Terraform y activarlas como etiquetas de costo.', lesson: 'm10-l05' },
      { id: 'cost-size', sev: 'baja', text: 'Las instancias y la base de datos están dimensionadas según su uso real.', cmd: 'aws compute-optimizer get-ec2-instance-recommendations', rec: 'Revisar dos semanas de métricas y ajustar el tamaño; evaluar Graviton.', lesson: 'm10-l05' },
    ],
  },
];

// Estado de ejemplo para que el kit abra mostrando cómo se ve una auditoría en curso.
const AUDIT_EXAMPLE = {
  client: 'Tienda Ejemplo (datos de muestra)',
  date: '',
  example: true,
  st: {
    'iam-root': 'fail', 'iam-humans': 'partial', 'iam-keys': 'fail', 'iam-admin': 'fail', 'iam-oidc': 'fail', 'iam-analyzer': 'fail',
    'net-ssh': 'fail', 'net-db': 'ok', 'net-tls': 'ok', 'net-sgref': 'partial', 'net-ssm': 'fail',
    'data-backup': 'ok', 'data-restore': 'fail', 'data-s3': 'ok', 'data-encrypt': 'partial', 'data-role': 'fail', 'data-version': 'fail',
    'comp-imds': 'fail', 'comp-patch': 'partial', 'comp-nonroot': 'fail', 'comp-scan': 'fail', 'comp-role': 'partial',
    'sec-git': 'fail', 'sec-store': 'fail', 'sec-rotate': 'fail', 'sec-env': 'ok',
    'app-authz': 'ok', 'app-validate': 'ok', 'app-session': 'partial', 'app-webhook': 'na', 'app-rate': 'fail', 'app-headers': 'fail', 'app-errors': 'ok',
    'ci-protect': 'ok', 'ci-deps': 'partial', 'ci-actions': 'fail', 'ci-scan': 'fail', 'ci-iac': 'fail', 'ci-rollback': 'fail',
    'obs-trail': 'fail', 'obs-alarms': 'fail', 'obs-guard': 'fail', 'obs-logs': 'partial', 'obs-uptime': 'ok',
    'res-rpo': 'fail', 'res-runbook': 'fail', 'res-spof': 'partial',
    'cost-budget': 'fail', 'cost-waste': 'partial', 'cost-tags': 'fail', 'cost-size': 'ok',
  },
  notes: {
    'net-ssh': 'sg-0a1b2c3d (web) permite 22 desde 0.0.0.0/0.',
    'sec-git': 'Archivo .env con credenciales de base de datos en el commit inicial.',
    'iam-keys': 'Llave del usuario deploy creada hace 14 meses, con AdministratorAccess.',
  },
};
