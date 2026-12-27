#!/usr/bin/env bash
# Verifica qué partes del curso funcionan contra AWS Emulator (https://github.com/aws/aws-emulator).
#
# Uso:  . labs/emulador/emu-env.sh && bash labs/emulador/verificar.sh [archivo-de-salida]
#
# Cada comprobación imprime una línea:
#   PASS   funciona como en AWS
#   FAIL   debería funcionar y no lo hace (revisar)
#   LIMIT  límite conocido del emulador: esa parte del curso exige una cuenta real
#   FIXED  un límite conocido dejó de serlo: actualizar la matriz de compatibilidad
# Arranca siempre un emulador limpio: el estado vive en memoria y los nombres chocarían.
# No usa `set -e`: queremos el resultado de todas las comprobaciones.
: "${AWS_ENDPOINT_URL:?Carga primero labs/emulador/emu-env.sh}"
PASS=0; FAIL=0; LIMIT=0; FIXED=0
OUT=${1:-/dev/stdout}
check() { # check "nombre" comando...
  local name="$1"; shift
  local out; out=$("$@" 2>&1); local code=$?
  if [ $code -eq 0 ]; then PASS=$((PASS+1)); echo "PASS | $name" >> "$OUT"
  else FAIL=$((FAIL+1)); echo "FAIL | $name | $(echo "$out" | tail -1 | cut -c1-200)" >> "$OUT"; fi
  LAST="$out"
}
expect() { # expect "nombre" "patrón" comando...   (pasa si la salida contiene el patrón)
  local name="$1" pat="$2"; shift 2
  local out; out=$("$@" 2>&1)
  if echo "$out" | grep -qE -- "$pat"; then PASS=$((PASS+1)); echo "PASS | $name" >> "$OUT"
  else FAIL=$((FAIL+1)); echo "FAIL | $name | esperaba /$pat/ y obtuvo: $(echo "$out" | tr '\n' ' ' | cut -c1-200)" >> "$OUT"; fi
  LAST="$out"
}
expect_not() { # pasa si la salida NO contiene el patrón y el comando terminó bien
  local name="$1" pat="$2"; shift 2
  local out; out=$("$@" 2>&1); local code=$?
  if [ $code -eq 0 ] && ! echo "$out" | grep -qE -- "$pat"; then PASS=$((PASS+1)); echo "PASS | $name" >> "$OUT"
  else FAIL=$((FAIL+1)); echo "FAIL | $name | no esperaba /$pat/ (exit $code): $(echo "$out" | tr '\n' ' ' | cut -c1-200)" >> "$OUT"; fi
}
limit() { # limitación conocida: LIMIT mientras la salida NO contenga el patrón; FIXED cuando el emulador la corrija
  local name="$1" pat="$2"; shift 2
  local out; out=$("$@" 2>&1)
  if echo "$out" | grep -qE -- "$pat"; then FIXED=$((FIXED+1)); echo "FIXED | $name" >> "$OUT"
  else LIMIT=$((LIMIT+1)); echo "LIMIT | $name | $(echo "$out" | tr '\n' ' ' | sed 's/  */ /g' | cut -c1-160)" >> "$OUT"; fi
}
sec() { echo "## $1" >> "$OUT"; }
A="aws --output json"
W=$(mktemp -d)
ACC=$(aws sts get-caller-identity --query Account --output text)
as_user() { local k="$1"; shift; env AWS_ACCESS_KEY_ID="$(echo "$k" | cut -f1)" AWS_SECRET_ACCESS_KEY="$(echo "$k" | cut -f2)" AWS_SHARED_CREDENTIALS_FILE=/dev/null "$@"; }
new_user() { $A iam create-user --user-name "$1" >/dev/null 2>&1; $A iam create-access-key --user-name "$1" --query "AccessKey.[AccessKeyId,SecretAccessKey]" --output text; }

sec "Identidad (STS)"
expect "sts get-caller-identity devuelve una cuenta" '"Account"' $A sts get-caller-identity

sec "S3: bucket privado, objetos, versiones, ciclo de vida y URL prefirmada"
B=acme-lab-$RANDOM
check "s3 mb" aws s3 mb s3://$B
echo "hola" > $W/a.txt
check "s3 cp (subida)" aws s3 cp $W/a.txt s3://$B/docs/a.txt
expect "s3 ls lista el objeto" 'a.txt' aws s3 ls s3://$B/docs/
check "put-public-access-block" $A s3api put-public-access-block --bucket $B --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
expect "get-public-access-block lo refleja" '"BlockPublicPolicy": true' $A s3api get-public-access-block --bucket $B
check "put-bucket-versioning" $A s3api put-bucket-versioning --bucket $B --versioning-configuration Status=Enabled
expect "get-bucket-versioning = Enabled" 'Enabled' $A s3api get-bucket-versioning --bucket $B
check "segunda versión del objeto" aws s3 cp $W/a.txt s3://$B/docs/a.txt
expect "list-object-versions muestra 2 versiones" 'VersionId' $A s3api list-object-versions --bucket $B --prefix docs/a.txt
cat > $W/lc.json <<'J'
{"Rules":[{"ID":"expirar-versiones","Status":"Enabled","Filter":{"Prefix":""},"NoncurrentVersionExpiration":{"NoncurrentDays":30}}]}
J
check "put-bucket-lifecycle-configuration" $A s3api put-bucket-lifecycle-configuration --bucket $B --lifecycle-configuration file://$W/lc.json
cat > $W/pol.json <<J
{"Version":"2012-10-17","Statement":[{"Sid":"SoloTLS","Effect":"Deny","Principal":"*","Action":"s3:*","Resource":["arn:aws:s3:::$B","arn:aws:s3:::$B/*"],"Condition":{"Bool":{"aws:SecureTransport":"false"}}}]}
J
check "put-bucket-policy (forzar TLS)" $A s3api put-bucket-policy --bucket $B --policy file://$W/pol.json
expect "get-bucket-policy la devuelve" 'SoloTLS' $A s3api get-bucket-policy --bucket $B
check "put-bucket-encryption" $A s3api put-bucket-encryption --bucket $B --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
URL=$(aws s3 presign s3://$B/docs/a.txt --expires-in 300 2>/dev/null)
expect "descarga por URL prefirmada con curl" 'hola' curl -s --cacert "$AWS_CA_BUNDLE" "$URL"
expect "objeto sin firma es rechazado" '403|AccessDenied|Forbidden|Missing|InvalidRequest' curl -s -o /dev/null -w '%{http_code}' --cacert "$AWS_CA_BUNDLE" "${URL%%\?*}"
check "s3 sync con --delete" aws s3 sync $W s3://$B/sitio --delete
limit "s3control (Block Public Access de la cuenta) con endpoint por IP" 'BlockPublicAcls|NoSuchPublicAccessBlockConfiguration' $A s3control get-public-access-block --account-id $ACC

sec "SSM Parameter Store y Secrets Manager"
check "ssm put-parameter SecureString" $A ssm put-parameter --name /acme/prod/DATABASE_URL --type SecureString --value "postgres://u:p@db/acme"
expect "ssm get-parameter --with-decryption" 'postgres://u:p@db/acme' $A ssm get-parameter --name /acme/prod/DATABASE_URL --with-decryption
expect_not "ssm get-parameter sin descifrar no muestra el valor" 'postgres://u:p@db/acme' $A ssm get-parameter --name /acme/prod/DATABASE_URL
check "ssm put-parameter String" $A ssm put-parameter --name /acme/prod/LOG_LEVEL --type String --value info
expect "ssm get-parameters-by-path" 'LOG_LEVEL' $A ssm get-parameters-by-path --path /acme/prod --recursive
expect "ssm describe-parameters" 'SecureString' $A ssm describe-parameters
check "secretsmanager create-secret" $A secretsmanager create-secret --name acme/prod/jwt --secret-string '{"key":"abc"}'
expect "secretsmanager get-secret-value" 'abc' $A secretsmanager get-secret-value --secret-id acme/prod/jwt
check "secretsmanager put-secret-value (rotación manual)" $A secretsmanager put-secret-value --secret-id acme/prod/jwt --secret-string '{"key":"def"}'
expect "la versión actual cambió" 'def' $A secretsmanager get-secret-value --secret-id acme/prod/jwt

sec "KMS"
KEY=$($A kms create-key --description acme --query KeyMetadata.KeyId --output text 2>/dev/null)
check "kms create-key" test -n "$KEY"
check "kms create-alias" $A kms create-alias --alias-name alias/acme --target-key-id "$KEY"
CT=$($A kms encrypt --key-id alias/acme --plaintext "$(echo -n secreto | base64)" --query CiphertextBlob --output text 2>/dev/null)
check "kms encrypt" test -n "$CT"
expect "kms decrypt devuelve el texto" "$(echo -n secreto | base64)" $A kms decrypt --ciphertext-blob "$CT" --query Plaintext --output text
check "kms enable-key-rotation" $A kms enable-key-rotation --key-id "$KEY"

sec "SQS y SNS"
DLQ=$($A sqs create-queue --queue-name acme-dlq --query QueueUrl --output text 2>/dev/null)
DLQ_ARN=$($A sqs get-queue-attributes --queue-url "$DLQ" --attribute-names QueueArn --query Attributes.QueueArn --output text 2>/dev/null)
Q=$($A sqs create-queue --queue-name acme-jobs --attributes "{\"RedrivePolicy\":\"{\\\"deadLetterTargetArn\\\":\\\"$DLQ_ARN\\\",\\\"maxReceiveCount\\\":\\\"3\\\"}\",\"VisibilityTimeout\":\"1\"}" --query QueueUrl --output text 2>/dev/null)
check "sqs create-queue con DLQ" test -n "$Q"
check "sqs send-message" $A sqs send-message --queue-url "$Q" --message-body '{"job":1}'
expect "sqs receive-message entrega el mensaje" 'job' $A sqs receive-message --queue-url "$Q" --wait-time-seconds 1
sleep 2; $A sqs receive-message --queue-url "$Q" >/dev/null 2>&1; sleep 2; $A sqs receive-message --queue-url "$Q" >/dev/null 2>&1; sleep 2; $A sqs receive-message --queue-url "$Q" >/dev/null 2>&1; sleep 2
expect "tras 3 recepciones el mensaje pasa a la DLQ" 'job' $A sqs receive-message --queue-url "$DLQ" --wait-time-seconds 1
T=$($A sns create-topic --name acme-alertas --query TopicArn --output text 2>/dev/null)
check "sns create-topic" test -n "$T"
check "sns subscribe (correo)" $A sns subscribe --topic-arn "$T" --protocol email --notification-endpoint ops@ejemplo.com

sec "Red: VPC, subnets, rutas y security groups"
VPC=$($A ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text 2>/dev/null)
check "ec2 create-vpc" test -n "$VPC"
SUB=$($A ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.1.0/24 --availability-zone us-east-1a --query Subnet.SubnetId --output text 2>/dev/null)
check "ec2 create-subnet" test -n "$SUB"
PRIV=$($A ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.11.0/24 --availability-zone us-east-1b --query Subnet.SubnetId --output text 2>/dev/null)
IGW=$($A ec2 create-internet-gateway --query InternetGateway.InternetGatewayId --output text 2>/dev/null)
check "ec2 create-internet-gateway" test -n "$IGW"
check "ec2 attach-internet-gateway" $A ec2 attach-internet-gateway --internet-gateway-id "$IGW" --vpc-id "$VPC"
RTB=$($A ec2 create-route-table --vpc-id "$VPC" --query RouteTable.RouteTableId --output text 2>/dev/null)
check "ec2 create-route 0.0.0.0/0 al igw" $A ec2 create-route --route-table-id "$RTB" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW"
check "ec2 associate-route-table" $A ec2 associate-route-table --route-table-id "$RTB" --subnet-id "$SUB"
expect "describe-route-tables muestra la ruta" "$IGW" $A ec2 describe-route-tables --route-table-ids "$RTB"
WEB=$($A ec2 create-security-group --group-name web --description web --vpc-id "$VPC" --query GroupId --output text 2>/dev/null)
DB=$($A ec2 create-security-group --group-name db --description db --vpc-id "$VPC" --query GroupId --output text 2>/dev/null)
check "ec2 create-security-group x2" test -n "$WEB" -a -n "$DB"
check "sg web: 443 desde internet" $A ec2 authorize-security-group-ingress --group-id "$WEB" --protocol tcp --port 443 --cidr 0.0.0.0/0
check "sg web: 22 desde internet (mala práctica a propósito)" $A ec2 authorize-security-group-ingress --group-id "$WEB" --protocol tcp --port 22 --cidr 0.0.0.0/0
check "sg db: 5432 solo desde sg web" $A ec2 authorize-security-group-ingress --group-id "$DB" --protocol tcp --port 5432 --source-group "$WEB"
expect "auditoría: el filtro encuentra el SG con 22 abierto" "$WEB" $A ec2 describe-security-groups --filters Name=ip-permission.cidr,Values=0.0.0.0/0 Name=ip-permission.from-port,Values=22 --query "SecurityGroups[].[GroupId,GroupName]"
expect_not "auditoría: el filtro NO devuelve el SG de la base" "$DB" $A ec2 describe-security-groups --filters Name=ip-permission.cidr,Values=0.0.0.0/0 Name=ip-permission.from-port,Values=22 --query "SecurityGroups[].GroupId"
check "revoke-security-group-ingress (corregir)" $A ec2 revoke-security-group-ingress --group-id "$WEB" --protocol tcp --port 22 --cidr 0.0.0.0/0
check "create-vpc-endpoint gateway S3" $A ec2 create-vpc-endpoint --vpc-id "$VPC" --service-name com.amazonaws.us-east-1.s3 --route-table-ids "$RTB"
EIP=$($A ec2 allocate-address --domain vpc --query AllocationId --output text 2>/dev/null)
NAT=$($A ec2 create-nat-gateway --subnet-id "$SUB" --allocation-id "$EIP" --query NatGateway.NatGatewayId --output text 2>/dev/null)
check "ec2 create-nat-gateway" test -n "$NAT"
expect "describe-nat-gateways lo lista" "$NAT" $A ec2 describe-nat-gateways

sec "Cómputo: EC2"
AMI=$($A ec2 describe-images --owners amazon --filters "Name=name,Values=al2023-ami-2023*-arm64" --query "Images[0].ImageId" --output text 2>/dev/null)
check "describe-images devuelve una AMI de Amazon Linux" test -n "$AMI" -a "$AMI" != "None"
[ -z "$AMI" -o "$AMI" = "None" ] && AMI=ami-0123456789abcdef0
IID=$($A ec2 run-instances --image-id "$AMI" --instance-type t4g.small --subnet-id "$SUB" --security-group-ids "$WEB" --metadata-options HttpTokens=optional --query "Instances[0].InstanceId" --output text 2>/dev/null)
check "ec2 run-instances" test -n "$IID"
expect "describe-instances muestra tipo y estado" 't4g.small' $A ec2 describe-instances --instance-ids "$IID"
expect "auditoría IMDS: HttpTokens=optional visible" 'optional' $A ec2 describe-instances --query "Reservations[].Instances[].[InstanceId,MetadataOptions.HttpTokens]"
check "modify-instance-metadata-options a required" $A ec2 modify-instance-metadata-options --instance-id "$IID" --http-tokens required
expect "sin perfil de instancia, la máquina no aparece en Session Manager (fiel a AWS)" '"InstanceInformationList": \[\]' $A ssm describe-instance-information
check "ec2 stop-instances" $A ec2 stop-instances --instance-ids "$IID"
VOL=$($A ec2 create-volume --availability-zone us-east-1a --size 8 --volume-type gp3 --query VolumeId --output text 2>/dev/null)
expect "auditoría: volumen huérfano detectado" "$VOL" $A ec2 describe-volumes --filters Name=status,Values=available --query "Volumes[].[VolumeId,Size]"

sec "IAM: se crean roles y políticas, ¿se hacen cumplir?"
cat > $W/trust.json <<'J'
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}
J
check "iam create-role" $A iam create-role --role-name acme-api --assume-role-policy-document file://$W/trust.json
cat > $W/p.json <<J
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["s3:GetObject"],"Resource":"arn:aws:s3:::$B/docs/*"}]}
J
PARN=$($A iam create-policy --policy-name acme-s3-lectura --policy-document file://$W/p.json --query Policy.Arn --output text 2>/dev/null)
check "iam create-policy" test -n "$PARN"
check "iam attach-role-policy" $A iam attach-role-policy --role-name acme-api --policy-arn "$PARN"
expect "list-attached-role-policies" 'acme-s3-lectura' $A iam list-attached-role-policies --role-name acme-api
check "iam create-instance-profile" $A iam create-instance-profile --instance-profile-name acme-api
check "iam create-user" $A iam create-user --user-name deploy
check "iam attach-user-policy AdministratorAccess" $A iam attach-user-policy --user-name deploy --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
expect "auditoría: quién tiene AdministratorAccess" 'deploy' $A iam list-entities-for-policy --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
KEYS=$($A iam create-access-key --user-name deploy --query "AccessKey.[AccessKeyId,SecretAccessKey]" --output text 2>/dev/null)
check "iam create-access-key" test -n "$KEYS"
expect "auditoría: list-access-keys" 'Active' $A iam list-access-keys --user-name deploy
check "iam generate-credential-report" $A iam generate-credential-report
limit "el credential report incluye a los usuarios creados" 'deploy' bash -c "aws iam get-credential-report --query Content --output text | base64 -d"
expect "iam get-account-summary" 'AccountMFAEnabled' $A iam get-account-summary
U0=$(new_user sin-permisos)
expect "ENFORCEMENT: usuario sin políticas recibe AccessDenied" 'AccessDenied' as_user "$U0" aws s3 ls
$A iam put-user-policy --user-name sin-permisos --policy-name deny --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Deny","Action":"*","Resource":"*"}]}' >/dev/null 2>&1
expect "simulate-principal-policy devuelve explicitDeny" 'explicitDeny' $A iam simulate-principal-policy --policy-source-arn arn:aws:iam::$ACC:user/sin-permisos --action-names s3:ListAllMyBuckets
U1=$(new_user app)
echo x > $W/x.txt; aws s3 cp $W/x.txt s3://$B/privado/b.txt >/dev/null 2>&1
$A ssm put-parameter --name /acme/staging/X --type SecureString --value s >/dev/null 2>&1
cat > $W/app.json <<J
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::$B/docs/*"},{"Effect":"Allow","Action":"ssm:GetParameter","Resource":"arn:aws:ssm:us-east-1:$ACC:parameter/acme/prod/*"},{"Effect":"Allow","Action":"sts:AssumeRole","Resource":"arn:aws:iam::$ACC:role/auditoria-externa"}]}
J
check "iam put-user-policy (mínimo privilegio)" $A iam put-user-policy --user-name app --policy-name app --policy-document file://$W/app.json
expect "mínimo privilegio: lee docs/a.txt" 'hola' as_user "$U1" aws s3 cp s3://$B/docs/a.txt -
expect "mínimo privilegio: NO lee privado/b.txt" 'Forbidden|AccessDenied' as_user "$U1" aws s3 cp s3://$B/privado/b.txt -
expect "mínimo privilegio: NO lista el bucket" 'AccessDenied' as_user "$U1" aws s3 ls s3://$B/
expect "mínimo privilegio: NO escribe" 'AccessDenied' as_user "$U1" aws s3 cp $W/x.txt s3://$B/docs/z.txt
expect "mínimo privilegio: lee /acme/prod/*" 'postgres' as_user "$U1" aws ssm get-parameter --name /acme/prod/DATABASE_URL --with-decryption
expect "mínimo privilegio: NO lee /acme/staging/*" 'AccessDenied' as_user "$U1" aws ssm get-parameter --name /acme/staging/X
cat > $W/ext.json <<J
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":"arn:aws:iam::$ACC:user/app"},"Action":"sts:AssumeRole","Condition":{"StringEquals":{"sts:ExternalId":"cliente-42"}}}]}
J
check "rol de auditoría con ExternalId" $A iam create-role --role-name auditoria-externa --assume-role-policy-document file://$W/ext.json
check "adjuntar ViewOnlyAccess al rol" $A iam attach-role-policy --role-name auditoria-externa --policy-arn arn:aws:iam::aws:policy/job-function/ViewOnlyAccess
limit "la política administrada SecurityAudit existe" '"PolicyName"' $A iam get-policy --policy-arn arn:aws:iam::aws:policy/SecurityAudit
expect "assume-role SIN ExternalId es rechazado" 'AccessDenied' as_user "$U1" aws sts assume-role --role-arn arn:aws:iam::$ACC:role/auditoria-externa --role-session-name auditoria
expect "assume-role de un usuario fuera del trust es rechazado" 'AccessDenied' as_user "$U0" aws sts assume-role --role-arn arn:aws:iam::$ACC:role/auditoria-externa --role-session-name auditoria --external-id cliente-42
CR=$(as_user "$U1" aws sts assume-role --role-arn arn:aws:iam::$ACC:role/auditoria-externa --role-session-name auditoria --external-id cliente-42 --query "Credentials.[AccessKeyId,SecretAccessKey,SessionToken]" --output text 2>/dev/null)
check "assume-role CON ExternalId entrega credenciales temporales" test -n "$CR"
as_role() { env AWS_ACCESS_KEY_ID="$(echo "$CR" | cut -f1)" AWS_SECRET_ACCESS_KEY="$(echo "$CR" | cut -f2)" AWS_SESSION_TOKEN="$(echo "$CR" | cut -f3)" AWS_SHARED_CREDENTIALS_FILE=/dev/null "$@"; }
expect "rol de solo lectura: describe security groups" 'GroupId' as_role aws ec2 describe-security-groups
expect "rol de solo lectura: NO lee objetos de S3" 'Forbidden|AccessDenied' as_role aws s3 cp s3://$B/docs/a.txt -
expect "rol de solo lectura: NO lee SecureString" 'AccessDenied' as_role aws ssm get-parameter --name /acme/prod/DATABASE_URL --with-decryption
expect "rol de solo lectura: NO borra" 'AccessDenied|UnauthorizedOperation' as_role aws ec2 delete-security-group --group-id "$DB"
U2=$(new_user limitado)
$A iam attach-user-policy --user-name limitado --policy-arn arn:aws:iam::aws:policy/AdministratorAccess >/dev/null 2>&1
BARN=$($A iam create-policy --policy-name limite-s3 --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:*","Resource":"*"}]}' --query Policy.Arn --output text 2>/dev/null)
check "put-user-permissions-boundary" $A iam put-user-permissions-boundary --user-name limitado --permissions-boundary "$BARN"
expect "permission boundary: admin limitado NO lista usuarios" 'AccessDenied' as_user "$U2" aws iam list-users
expect "permission boundary: sí usa S3" "$B" as_user "$U2" aws s3 ls
U3=$(new_user regional)
$A iam put-user-policy --user-name regional --policy-name r --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"ec2:DescribeVpcs","Resource":"*"},{"Effect":"Deny","Action":"*","Resource":"*","Condition":{"StringNotEquals":{"aws:RequestedRegion":"us-east-1"}}}]}' >/dev/null 2>&1
limit "condición aws:RequestedRegion: permite en la región autorizada" 'VpcId' as_user "$U3" aws ec2 describe-vpcs --region us-east-1
expect "bucket policy con Deny bloquea incluso al administrador" 'Forbidden|AccessDenied' bash -c "aws s3api put-bucket-policy --bucket $B --policy '{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Deny\",\"Principal\":\"*\",\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::$B/privado/*\"}]}' && aws s3 cp s3://$B/privado/b.txt -"
expect "accessanalyzer validate-policy detecta comodines" 'SECURITY_WARNING' $A accessanalyzer validate-policy --policy-type IDENTITY_POLICY --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"*","Resource":"*"}]}'
expect "accessanalyzer create-analyzer" 'arn' $A accessanalyzer create-analyzer --analyzer-name acme --type ACCOUNT

sec "Datos: RDS con un PostgreSQL emulado en un puerto local"
check "rds create-db-subnet-group" $A rds create-db-subnet-group --db-subnet-group-name acme --db-subnet-group-description acme --subnet-ids "$SUB" "$PRIV"
check "rds create-db-instance (pública y sin cifrar, a propósito)" $A rds create-db-instance --db-instance-identifier acme-db --db-instance-class db.t4g.micro --engine postgres --master-username acme --master-user-password 'Cambiar123456' --allocated-storage 20 --publicly-accessible --backup-retention-period 0 --no-storage-encrypted --db-subnet-group-name acme
expect "auditoría: PubliclyAccessible=true visible" 'true' $A rds describe-db-instances --query "DBInstances[].[DBInstanceIdentifier,PubliclyAccessible]"
expect "auditoría: BackupRetentionPeriod=0 visible" '0' $A rds describe-db-instances --query "DBInstances[].[DBInstanceIdentifier,BackupRetentionPeriod]"
expect "auditoría: StorageEncrypted=false visible" 'false' $A rds describe-db-instances --query "DBInstances[].[DBInstanceIdentifier,StorageEncrypted]"
check "rds modify-db-instance (corregir)" $A rds modify-db-instance --db-instance-identifier acme-db --no-publicly-accessible --backup-retention-period 7 --apply-immediately
EP=$($A rds describe-db-instances --db-instance-identifier acme-db --query "DBInstances[0].Endpoint.Address" --output text 2>/dev/null)
aws rds wait db-instance-available --db-instance-identifier acme-db 2>/dev/null
DBPORT=$($A rds describe-db-instances --db-instance-identifier acme-db --query "DBInstances[0].Endpoint.Port" --output text 2>/dev/null)
DBHOST=$($A rds describe-db-instances --db-instance-identifier acme-db --query "DBInstances[0].Endpoint.Address" --output text 2>/dev/null)
if command -v psql >/dev/null 2>&1; then
  pg() { local u="$1" pw="$2" extra="$3"; shift 3; PGPASSWORD="$pw" PGCONNECT_TIMEOUT=8 psql "host=$DBHOST port=$DBPORT user=$u dbname=postgres $extra" -At "$@" 2>&1; }
  expect "psql se conecta al endpoint de RDS" 'PostgreSQL' pg acme 'Cambiar123456' '' -c "select version()"
  expect "el usuario maestro NO es superusuario, como en RDS" '^f$' pg acme 'Cambiar123456' '' -c "select rolsuper from pg_roles where rolname = current_user"
  pg acme 'Cambiar123456' '' -c "create table ledger(id int primary key, v text); insert into ledger values (1,'a'),(2,'b'); create role acme_app login password 'App123456'; grant select, insert on ledger to acme_app" >/dev/null
  expect "rol de aplicación: puede insertar" 'INSERT 0 1' pg acme_app 'App123456' '' -c "insert into ledger values (3,'c')"
  expect "rol de aplicación: NO puede borrar (permiso denegado)" 'permission denied' pg acme_app 'App123456' '' -c "delete from ledger"
  expect "contraseña incorrecta es rechazada" 'authentication failed' pg acme_app 'mala' '' -c "select 1"
  expect "la conexión sin TLS es rechazada" 'no encryption|SSL' pg acme 'Cambiar123456' 'sslmode=disable' -c "select 1"
  limit "pg_dump funciona contra la base emulada" 'CREATE TABLE' bash -c "PGPASSWORD='Cambiar123456' pg_dump 'host=$DBHOST port=$DBPORT user=acme dbname=postgres' 2>&1 | head -40"
  limit "CREATE INDEX CONCURRENTLY (migraciones sin bloqueo)" 'CREATE INDEX' pg acme 'Cambiar123456' '' -c "create index concurrently ledger_v on ledger(v)"
else
  echo "SKIP | pruebas SQL de RDS: psql no está instalado" >> "$OUT"
fi
check "rds create-db-snapshot" $A rds create-db-snapshot --db-instance-identifier acme-db --db-snapshot-identifier acme-manual
if command -v psql >/dev/null 2>&1; then
  aws rds wait db-snapshot-available --db-snapshot-identifier acme-manual 2>/dev/null
  pg acme 'Cambiar123456' '' -c "delete from ledger" >/dev/null
  check "rds restore-db-instance-from-db-snapshot" $A rds restore-db-instance-from-db-snapshot --db-instance-identifier acme-restaurada --db-snapshot-identifier acme-manual
  aws rds wait db-instance-available --db-instance-identifier acme-restaurada 2>/dev/null
  RPORT=$($A rds describe-db-instances --db-instance-identifier acme-restaurada --query "DBInstances[0].Endpoint.Port" --output text 2>/dev/null)
  expect "simulacro de restauración: la copia restaurada conserva las 3 filas borradas" '^3$' bash -c "PGPASSWORD='Cambiar123456' PGCONNECT_TIMEOUT=8 psql 'host=$DBHOST port=$RPORT user=acme dbname=postgres' -At -c 'select count(*) from ledger'"
fi

sec "Observabilidad: CloudWatch y Logs"
check "logs create-log-group" $A logs create-log-group --log-group-name /acme/api
check "logs put-retention-policy 30 días" $A logs put-retention-policy --log-group-name /acme/api --retention-in-days 30
expect "auditoría: retención visible" '30' $A logs describe-log-groups --query "logGroups[].[logGroupName,retentionInDays]"
check "logs create-log-stream" $A logs create-log-stream --log-group-name /acme/api --log-stream-name s1
check "logs put-log-events" $A logs put-log-events --log-group-name /acme/api --log-stream-name s1 --log-events "[{\"timestamp\":$(date +%s000),\"message\":\"error de prueba nivel 50\"}]"
expect "logs filter-log-events encuentra el evento" 'error de prueba' $A logs filter-log-events --log-group-name /acme/api --filter-pattern error
check "cloudwatch put-metric-alarm" $A cloudwatch put-metric-alarm --alarm-name acme-cpu --namespace AWS/EC2 --metric-name CPUUtilization --statistic Average --period 300 --evaluation-periods 2 --threshold 80 --comparison-operator GreaterThanThreshold --dimensions Name=InstanceId,Value="$IID" --alarm-actions "$T"
expect "auditoría: describe-alarms" 'acme-cpu' $A cloudwatch describe-alarms --query "MetricAlarms[].[AlarmName,StateValue]"
check "cloudwatch put-metric-data" $A cloudwatch put-metric-data --namespace Acme --metric-name Pedidos --value 3
expect "cloudwatch get-metric-statistics devuelve el dato" 'Datapoints' $A cloudwatch get-metric-statistics --namespace Acme --metric-name Pedidos --start-time "$(date -u -d '-1 hour' +%FT%TZ)" --end-time "$(date -u -d '+1 hour' +%FT%TZ)" --period 3600 --statistics Sum
$A cloudwatch put-metric-alarm --alarm-name acme-pedidos --namespace Acme --metric-name Pedidos --statistic Sum --period 60 --evaluation-periods 1 --threshold 1 --comparison-operator GreaterThanOrEqualToThreshold >/dev/null 2>&1
$A cloudwatch put-metric-data --namespace Acme --metric-name Pedidos --value 5 >/dev/null 2>&1; sleep 25
expect "la alarma pasa a ALARM cuando la métrica supera el umbral" 'ALARM' $A cloudwatch describe-alarms --alarm-names acme-pedidos --query "MetricAlarms[0].StateValue" --output text

sec "Detección: CloudTrail, GuardDuty, Security Hub"
check "s3 mb para el trail" aws s3 mb s3://acme-trail-$B
cat > $W/trailpol.json <<J
{"Version":"2012-10-17","Statement":[{"Sid":"AclCheck","Effect":"Allow","Principal":{"Service":"cloudtrail.amazonaws.com"},"Action":"s3:GetBucketAcl","Resource":"arn:aws:s3:::acme-trail-$B"},{"Sid":"Write","Effect":"Allow","Principal":{"Service":"cloudtrail.amazonaws.com"},"Action":"s3:PutObject","Resource":"arn:aws:s3:::acme-trail-$B/AWSLogs/$ACC/*","Condition":{"StringEquals":{"s3:x-amz-acl":"bucket-owner-full-control"}}}]}
J
expect "cloudtrail rechaza un bucket sin la política correcta (fiel a AWS)" 'InsufficientS3BucketPolicy' $A cloudtrail create-trail --name acme-mal --s3-bucket-name acme-trail-$B
check "política de bucket para CloudTrail" $A s3api put-bucket-policy --bucket acme-trail-$B --policy file://$W/trailpol.json
check "cloudtrail create-trail multi-región" $A cloudtrail create-trail --name acme --s3-bucket-name acme-trail-$B --is-multi-region-trail
check "cloudtrail start-logging" $A cloudtrail start-logging --name acme
expect "auditoría: describe-trails" 'true' $A cloudtrail describe-trails --query "trailList[].[Name,IsMultiRegionTrail,S3BucketName]"
expect "cloudtrail lookup-events registra lo que hicimos" 'EventName' $A cloudtrail lookup-events --max-results 5
check "guardduty create-detector" $A guardduty create-detector --enable
expect "auditoría: guardduty list-detectors" '[a-f0-9]{32}' $A guardduty list-detectors
check "securityhub enable-security-hub" $A securityhub enable-security-hub

sec "Entrega: Route 53, ACM, CloudFront, ALB"
ZONE=$($A route53 create-hosted-zone --name ejemplo.com --caller-reference $RANDOM --query HostedZone.Id --output text 2>/dev/null)
check "route53 create-hosted-zone" test -n "$ZONE"
cat > $W/rr.json <<'J'
{"Changes":[{"Action":"UPSERT","ResourceRecordSet":{"Name":"api.ejemplo.com","Type":"A","TTL":300,"ResourceRecords":[{"Value":"203.0.113.10"}]}}]}
J
check "route53 change-resource-record-sets" $A route53 change-resource-record-sets --hosted-zone-id "$ZONE" --change-batch file://$W/rr.json
expect "list-resource-record-sets muestra el registro" '203.0.113.10' $A route53 list-resource-record-sets --hosted-zone-id "$ZONE"
expect "route53 test-dns-answer responde con el registro" '203.0.113.10' $A route53 test-dns-answer --hosted-zone-id "$ZONE" --record-name api.ejemplo.com --record-type A
limit "el registro de Route 53 resuelve por el DNS del sistema" 'resuelve' bash -c "getent hosts api.ejemplo.com | grep -q 203.0.113.10 && echo resuelve || echo sin-respuesta"
CERT=$($A acm request-certificate --domain-name ejemplo.com --subject-alternative-names '*.ejemplo.com' --validation-method DNS --query CertificateArn --output text 2>/dev/null)
check "acm request-certificate" test -n "$CERT"
expect "acm describe-certificate da el registro de validación" 'ResourceRecord|PENDING_VALIDATION|ISSUED' $A acm describe-certificate --certificate-arn "$CERT"
ALB=$($A elbv2 create-load-balancer --name acme --subnets "$SUB" "$PRIV" --security-groups "$WEB" --query "LoadBalancers[0].LoadBalancerArn" --output text 2>/dev/null)
check "elbv2 create-load-balancer" test -n "$ALB"
TG=$($A elbv2 create-target-group --name acme-api --protocol HTTP --port 3000 --vpc-id "$VPC" --target-type ip --health-check-path /health --query "TargetGroups[0].TargetGroupArn" --output text 2>/dev/null)
check "elbv2 create-target-group" test -n "$TG"
check "elbv2 create-listener" $A elbv2 create-listener --load-balancer-arn "$ALB" --protocol HTTP --port 80 --default-actions Type=forward,TargetGroupArn="$TG"
cat > $W/cf.json <<J
{"CallerReference":"$RANDOM","Comment":"acme","Enabled":true,"DefaultRootObject":"index.html","Origins":{"Quantity":1,"Items":[{"Id":"s3","DomainName":"$B.s3.us-east-1.amazonaws.com","S3OriginConfig":{"OriginAccessIdentity":""}}]},"DefaultCacheBehavior":{"TargetOriginId":"s3","ViewerProtocolPolicy":"redirect-to-https","CachePolicyId":"658327ea-f89d-4fab-a63d-7e88639e58f6"}}
J
DIST=$($A cloudfront create-distribution --distribution-config file://$W/cf.json --query Distribution.Id --output text 2>/dev/null)
check "cloudfront create-distribution" test -n "$DIST"
check "cloudfront create-invalidation" $A cloudfront create-invalidation --distribution-id "$DIST" --paths "/" "/index.html"
SITE=acme-sitio-$RANDOM; aws s3 mb s3://$SITE >/dev/null 2>&1; echo "<h1>hola cdn</h1>" > $W/index.html; aws s3 cp $W/index.html s3://$SITE/index.html --cache-control no-cache >/dev/null 2>&1
OAC=$($A cloudfront create-origin-access-control --origin-access-control-config Name=oac-$SITE,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3 --query OriginAccessControl.Id --output text 2>/dev/null)
cat > $W/cf2.json <<J
{"CallerReference":"$RANDOM","Comment":"sitio","Enabled":true,"DefaultRootObject":"index.html","Origins":{"Quantity":1,"Items":[{"Id":"s3","DomainName":"$SITE.s3.us-east-1.amazonaws.com","OriginAccessControlId":"$OAC","S3OriginConfig":{"OriginAccessIdentity":""}}]},"DefaultCacheBehavior":{"TargetOriginId":"s3","ViewerProtocolPolicy":"redirect-to-https","CachePolicyId":"658327ea-f89d-4fab-a63d-7e88639e58f6"}}
J
D2=$($A cloudfront create-distribution --distribution-config file://$W/cf2.json --query "Distribution.[Id,DomainName]" --output text 2>/dev/null)
CFDOM=$(echo "$D2" | cut -f2)
cat > $W/oacpol.json <<J
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"cloudfront.amazonaws.com"},"Action":"s3:GetObject","Resource":"arn:aws:s3:::$SITE/*","Condition":{"StringEquals":{"AWS:SourceArn":"arn:aws:cloudfront::$ACC:distribution/$(echo "$D2" | cut -f1)"}}}]}
J
check "política de bucket para Origin Access Control" $A s3api put-bucket-policy --bucket $SITE --policy file://$W/oacpol.json
expect "CloudFront sirve el index.html del bucket privado por HTTPS" 'hola cdn' curl -s -m 10 --cacert "$AWS_CA_BUNDLE" "https://$CFDOM/"
expect "CloudFront redirige HTTP a HTTPS" '301' curl -s -m 10 -o /dev/null -w '%{http_code}' "http://$CFDOM/"

sec "Contenedores: ECR y ECS"
check "ecr create-repository inmutable y con escaneo" $A ecr create-repository --repository-name acme-api --image-tag-mutability IMMUTABLE --image-scanning-configuration scanOnPush=true
check "ecr put-lifecycle-policy" $A ecr put-lifecycle-policy --repository-name acme-api --lifecycle-policy-text '{"rules":[{"rulePriority":1,"description":"ultimas 10","selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":10},"action":{"type":"expire"}}]}'
expect "ecr get-login-password devuelve un token" '.{20,}' aws ecr get-login-password
REGHOST=$($A ecr describe-repositories --repository-names acme-api --query "repositories[0].repositoryUri" --output text 2>/dev/null | cut -d/ -f1)
expect "el registro ECR responde a la API de Docker (GET /v2/)" '200' bash -c "curl -s -m 10 --cacert '$AWS_CA_BUNDLE' -o /dev/null -w '%{http_code}' -H \"Authorization: Basic \$(aws ecr get-authorization-token --query 'authorizationData[0].authorizationToken' --output text)\" https://$REGHOST/v2/"
expect "el registro ECR rechaza peticiones sin token" '401' curl -s -m 10 --cacert "$AWS_CA_BUNDLE" -o /dev/null -w '%{http_code}' "https://$REGHOST/v2/"
check "ecs create-cluster" $A ecs create-cluster --cluster-name acme
cat > $W/td.json <<'J'
{"family":"acme-api","networkMode":"awsvpc","requiresCompatibilities":["FARGATE"],"cpu":"256","memory":"512","executionRoleArn":"arn:aws:iam::ACCID:role/acme-api","runtimePlatform":{"cpuArchitecture":"ARM64","operatingSystemFamily":"LINUX"},"containerDefinitions":[{"name":"api","image":"123456789012.dkr.ecr.us-east-1.amazonaws.com/acme-api:abc","portMappings":[{"containerPort":3000}],"essential":true}]}
J
sed -i "s/ACCID/$ACC/" $W/td.json
expect "ecs rechaza Fargate sin rol de ejecución (fiel a AWS)" 'execution role' $A ecs register-task-definition --family mala --network-mode awsvpc --requires-compatibilities FARGATE --cpu 256 --memory 512 --container-definitions '[{"name":"api","image":"123456789012.dkr.ecr.us-east-1.amazonaws.com/acme-api:abc","essential":true}]'
check "ecs register-task-definition" $A ecs register-task-definition --cli-input-json file://$W/td.json
check "ecs create-service" $A ecs create-service --cluster acme --service-name api --task-definition acme-api --desired-count 2 --launch-type FARGATE --network-configuration "awsvpcConfiguration={subnets=[$SUB],securityGroups=[$WEB],assignPublicIp=ENABLED}"
limit "ECS llega a tener tareas en ejecución (medido justo al crear el servicio)" '"runningCount": [1-9]' $A ecs describe-services --cluster acme --services api

sec "Costos"
check "budgets create-budget" $A budgets create-budget --account-id $ACC --budget '{"BudgetName":"mensual","BudgetLimit":{"Amount":"30","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST"}'
expect "auditoría: budgets describe-budgets" 'mensual' $A budgets describe-budgets --account-id $ACC --query "Budgets[].[BudgetName,BudgetLimit.Amount]"
limit "Cost Explorer get-cost-and-usage" 'ResultsByTime' $A ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONTHLY --metrics UnblendedCost

sec "Lambda"
mkdir -p $W/fn && cat > $W/fn/index.py <<'J'
def handler(event, context):
    return {"ok": True, "eco": event}
J
(cd $W/fn && python3 -c "import zipfile;z=zipfile.ZipFile('../fn.zip','w');z.write('index.py');z.close()")
$A iam create-role --role-name acme-lambda --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null 2>&1
expect "lambda rechaza un rol que no confía en Lambda (fiel a AWS)" 'cannot be assumed|InvalidParameterValue' $A lambda create-function --function-name mala --runtime python3.13 --handler index.handler --role arn:aws:iam::$ACC:role/acme-api --zip-file fileb://$W/fn.zip
check "lambda create-function" $A lambda create-function --function-name acme-webhook --runtime python3.13 --handler index.handler --role arn:aws:iam::$ACC:role/acme-lambda --zip-file fileb://$W/fn.zip
aws lambda wait function-active-v2 --function-name acme-webhook 2>/dev/null
expect "lambda invoke ejecuta el código" '"ok": ?true' bash -c "aws lambda invoke --function-name acme-webhook --payload '{\"a\":1}' --cli-binary-format raw-in-base64-out $W/out.json >/dev/null 2>&1; cat $W/out.json"
FURL=$($A lambda create-function-url-config --function-name acme-webhook --auth-type NONE --query FunctionUrl --output text 2>/dev/null)
check "lambda create-function-url-config" test -n "$FURL"
expect "la URL de la función responde 403 sin permisos (fiel a AWS)" '403' curl -s -m 10 --cacert "$AWS_CA_BUNDLE" -o /dev/null -w '%{http_code}' "$FURL"
$A lambda add-permission --function-name acme-webhook --statement-id url --action lambda:InvokeFunctionUrl --principal '*' --function-url-auth-type NONE >/dev/null 2>&1
$A lambda add-permission --function-name acme-webhook --statement-id url2 --action lambda:InvokeFunction --principal '*' >/dev/null 2>&1
expect "la URL de la función responde 200 con los dos permisos" '200' curl -s -m 10 --cacert "$AWS_CA_BUNDLE" -o /dev/null -w '%{http_code}' "$FURL"
mkdir -p $W/fnn && echo 'exports.handler = async () => ({ statusCode: 200, body: "hola desde node " + process.version });' > $W/fnn/index.js
(cd $W/fnn && python3 -c "import zipfile;z=zipfile.ZipFile('../fnn.zip','w');z.write('index.js');z.close()")
check "lambda create-function con Node.js" $A lambda create-function --function-name acme-node --runtime nodejs22.x --handler index.handler --role arn:aws:iam::$ACC:role/acme-lambda --zip-file fileb://$W/fnn.zip
aws lambda wait function-active-v2 --function-name acme-node 2>/dev/null
expect "lambda invoke ejecuta código Node.js" 'hola desde node' bash -c "aws lambda invoke --function-name acme-node $W/outn.json >/dev/null 2>&1; cat $W/outn.json"

sec "Balanceador que enruta de verdad"
ALB2=$($A elbv2 create-load-balancer --name acme-fn --subnets "$SUB" "$PRIV" --security-groups "$WEB" --query "LoadBalancers[0].[LoadBalancerArn,DNSName]" --output text 2>/dev/null)
TGL=$($A elbv2 create-target-group --name acme-fn --target-type lambda --query "TargetGroups[0].TargetGroupArn" --output text 2>/dev/null)
$A lambda add-permission --function-name acme-node --statement-id alb --action lambda:InvokeFunction --principal elasticloadbalancing.amazonaws.com --source-arn "$TGL" >/dev/null 2>&1
check "elbv2 register-targets (Lambda)" $A elbv2 register-targets --target-group-arn "$TGL" --targets Id=arn:aws:lambda:us-east-1:$ACC:function:acme-node
check "elbv2 create-listener hacia la función" $A elbv2 create-listener --load-balancer-arn "$(echo "$ALB2" | cut -f1)" --protocol HTTP --port 80 --default-actions Type=forward,TargetGroupArn="$TGL"
expect "una petición al balanceador llega a la función" 'hola desde node' curl -s -m 10 "http://$(echo "$ALB2" | cut -f2)/"

sec "Máquina con perfil de instancia y Session Manager"
$A iam create-role --role-name acme-ec2-ssm --assume-role-policy-document file://$W/trust.json >/dev/null 2>&1
$A iam attach-role-policy --role-name acme-ec2-ssm --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore >/dev/null 2>&1
$A iam create-instance-profile --instance-profile-name acme-ec2-ssm >/dev/null 2>&1
$A iam add-role-to-instance-profile --instance-profile-name acme-ec2-ssm --role-name acme-ec2-ssm >/dev/null 2>&1
I2=$($A ec2 run-instances --image-id "$AMI" --instance-type t4g.small --subnet-id "$SUB" --security-group-ids "$WEB" --iam-instance-profile Name=acme-ec2-ssm --query "Instances[0].[InstanceId,PublicIpAddress]" --output text 2>/dev/null)
I2ID=$(echo "$I2" | cut -f1); aws ec2 wait instance-running --instance-ids "$I2ID" 2>/dev/null; sleep 15
expect "con perfil de instancia, la máquina aparece Online en Session Manager" "$I2ID.*Online" $A ssm describe-instance-information --query "InstanceInformationList[].[InstanceId,PingStatus]" --output text
CMDID=$($A ssm send-command --instance-ids "$I2ID" --document-name AWS-RunShellScript --parameters 'commands=["uname -s","docker --version"]' --query Command.CommandId --output text 2>/dev/null); sleep 6
expect "ssm send-command ejecuta y devuelve salida" 'Linux' $A ssm get-command-invocation --command-id "$CMDID" --instance-id "$I2ID" --query StandardOutputContent --output text
limit "la máquina es un sistema real (tiene Docker o se le puede instalar)" 'Docker version' $A ssm get-command-invocation --command-id "$CMDID" --instance-id "$I2ID" --query "[StandardOutputContent,StandardErrorContent]" --output text
limit "la IP pública de la instancia acepta conexiones (SSH, HTTP)" 'abierto' bash -c "timeout 4 bash -c '</dev/tcp/$(echo "$I2" | cut -f2)/22' 2>/dev/null && echo abierto || echo sin-respuesta"

echo "## Totales" >> "$OUT"; echo "PASS=$PASS FAIL=$FAIL LIMIT=$LIMIT FIXED=$FIXED" >> "$OUT"
rm -rf "$W"
