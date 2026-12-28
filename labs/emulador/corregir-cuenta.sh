#!/usr/bin/env bash
# Solución de referencia para la cuenta sembrada. Léela después de intentar la corrección por tu cuenta.
# Cada bloque corresponde a un control del kit de auditoría.
# Uso:  . labs/emulador/emu-env.sh && bash labs/emulador/corregir-cuenta.sh
set -u
case "${AWS_ENDPOINT_URL:-}" in https://127.0.0.1:*|https://localhost:*) ;; *) echo "Carga primero labs/emulador/emu-env.sh" >&2; exit 1 ;; esac
ACC=$(aws sts get-caller-identity --query Account --output text)
A="aws --output text"
q() { "$@" >/dev/null 2>&1 || echo "  aviso: falló: $*" >&2; }
B=tienda-archivos-$ACC
SGWEB=$($A ec2 describe-security-groups --filters Name=group-name,Values=tienda-web --query "SecurityGroups[0].GroupId")
SGDB=$($A ec2 describe-security-groups --filters Name=group-name,Values=tienda-db --query "SecurityGroups[0].GroupId")

# net-ssh: cerrar SSH. El acceso administrativo va por Session Manager.
q aws ec2 revoke-security-group-ingress --group-id "$SGWEB" --protocol tcp --port 22 --cidr 0.0.0.0/0

# net-sgref: la base solo acepta al security group de la aplicación.
q aws ec2 revoke-security-group-ingress --group-id "$SGDB" --protocol tcp --port 5432 --cidr 0.0.0.0/0
q aws ec2 authorize-security-group-ingress --group-id "$SGDB" --protocol tcp --port 5432 --source-group "$SGWEB"

# iam-keys e iam-admin: fuera la llave y el permiso de administrador del usuario de despliegue.
for K in $($A iam list-access-keys --user-name deploy --query "AccessKeyMetadata[].AccessKeyId"); do
  q aws iam update-access-key --user-name deploy --access-key-id "$K" --status Inactive
  q aws iam delete-access-key --user-name deploy --access-key-id "$K"
done
q aws iam detach-user-policy --user-name deploy --policy-arn arn:aws:iam::aws:policy/AdministratorAccess

# comp-role: el rol de la instancia pasa de administrador a lo que la API usa de verdad.
q aws iam detach-role-policy --role-name tienda-api --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
q aws iam attach-role-policy --role-name tienda-api --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
q aws iam put-role-policy --role-name tienda-api --policy-name app --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[
  {\"Effect\":\"Allow\",\"Action\":[\"s3:GetObject\",\"s3:PutObject\"],\"Resource\":\"arn:aws:s3:::$B/*\"},
  {\"Effect\":\"Allow\",\"Action\":\"ssm:GetParametersByPath\",\"Resource\":\"arn:aws:ssm:us-east-1:$ACC:parameter/tienda/prod\"},
  {\"Effect\":\"Allow\",\"Action\":\"ssm:GetParameter\",\"Resource\":\"arn:aws:ssm:us-east-1:$ACC:parameter/tienda/prod/*\"}]}"

# iam-analyzer
q aws accessanalyzer create-analyzer --analyzer-name tienda --type ACCOUNT

# comp-imds: IMDSv2 obligatorio en todas las instancias.
for I in $($A ec2 describe-instances --query "Reservations[].Instances[?State.Name!='terminated'].InstanceId"); do
  q aws ec2 modify-instance-metadata-options --instance-id "$I" --http-tokens required
done

# cost-waste: borrar volúmenes sin adjuntar (en un cliente real, primero se hace snapshot y se confirma).
for V in $($A ec2 describe-volumes --filters Name=status,Values=available --query "Volumes[].VolumeId"); do
  q aws ec2 delete-volume --volume-id "$V"
done

# net-db y data-backup: base privada y con respaldos.
q aws rds modify-db-instance --db-instance-identifier tienda-db --no-publicly-accessible --backup-retention-period 7 --apply-immediately

# data-encrypt: una base sin cifrar no se cifra en sitio. Se copia un snapshot cifrado y se restaura desde él.
q aws rds create-db-snapshot --db-instance-identifier tienda-db --db-snapshot-identifier tienda-db-previo
aws rds wait db-snapshot-available --db-snapshot-identifier tienda-db-previo 2>/dev/null
q aws rds copy-db-snapshot --source-db-snapshot-identifier tienda-db-previo --target-db-snapshot-identifier tienda-db-cifrado --kms-key-id alias/aws/rds

# data-version y data-s3
q aws s3api put-bucket-versioning --bucket "$B" --versioning-configuration Status=Enabled
q aws s3api put-public-access-block --bucket "$B" --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# sec-store: el secreto pasa a SecureString. En un caso real, además se rota: ya estuvo en texto plano.
q aws ssm put-parameter --name /tienda/prod/DB_PASSWORD --type SecureString --value 'Tienda123456' --overwrite

# obs-logs
q aws logs put-retention-policy --log-group-name /tienda/api --retention-in-days 30

# obs-trail: bucket con la política que CloudTrail exige, y trail multi-región.
T=tienda-trail-$ACC
q aws s3 mb "s3://$T"
q aws s3api put-bucket-policy --bucket "$T" --policy "{\"Version\":\"2012-10-17\",\"Statement\":[
  {\"Sid\":\"AclCheck\",\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"cloudtrail.amazonaws.com\"},\"Action\":\"s3:GetBucketAcl\",\"Resource\":\"arn:aws:s3:::$T\"},
  {\"Sid\":\"Write\",\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"cloudtrail.amazonaws.com\"},\"Action\":\"s3:PutObject\",\"Resource\":\"arn:aws:s3:::$T/AWSLogs/$ACC/*\",\"Condition\":{\"StringEquals\":{\"s3:x-amz-acl\":\"bucket-owner-full-control\"}}}]}"
q aws cloudtrail create-trail --name tienda --s3-bucket-name "$T" --is-multi-region-trail
q aws cloudtrail start-logging --name tienda

# obs-guard
q aws guardduty create-detector --enable

# obs-alarms: una alarma mínima que avisa a alguien.
TOPIC=$($A sns create-topic --name tienda-alertas --query TopicArn)
q aws sns subscribe --topic-arn "$TOPIC" --protocol email --notification-endpoint ops@ejemplo.com
I=$($A ec2 describe-instances --query "Reservations[0].Instances[0].InstanceId")
q aws cloudwatch put-metric-alarm --alarm-name tienda-cpu-alta --namespace AWS/EC2 --metric-name CPUUtilization --statistic Average \
  --period 300 --evaluation-periods 2 --threshold 80 --comparison-operator GreaterThanThreshold \
  --dimensions Name=InstanceId,Value="$I" --alarm-actions "$TOPIC"

echo "Corrección aplicada. Comprueba con: bash labs/emulador/comprobar-cuenta.sh"
