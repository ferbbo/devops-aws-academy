#!/usr/bin/env bash
# Crea a propósito una cuenta mal configurada dentro del emulador, para practicar auditoría.
# NUNCA lo ejecutes contra una cuenta real: el script se niega si no está apuntando al emulador.
#
# Uso:  . labs/emulador/emu-env.sh && bash labs/emulador/sembrar-cuenta-vulnerable.sh
set -u
case "${AWS_ENDPOINT_URL:-}" in
  https://127.0.0.1:*|https://localhost:*) ;;
  *) echo "AWS_ENDPOINT_URL no apunta al emulador. Carga primero labs/emulador/emu-env.sh" >&2; exit 1 ;;
esac
ACC=$(aws sts get-caller-identity --query Account --output text)
if [ "$ACC" != "000000000000" ]; then echo "La cuenta es $ACC, no la del emulador. No continúo." >&2; exit 1; fi
A="aws --output text"
q() { "$@" >/dev/null 2>&1 || echo "  aviso: falló: $*" >&2; }
echo "Sembrando la cuenta de la Tienda Ejemplo en el emulador..."

# --- Red
VPC=$($A ec2 create-vpc --cidr-block 10.50.0.0/16 --query Vpc.VpcId)
IGW=$($A ec2 create-internet-gateway --query InternetGateway.InternetGatewayId)
q aws ec2 attach-internet-gateway --internet-gateway-id "$IGW" --vpc-id "$VPC"
SUBA=$($A ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.50.1.0/24 --availability-zone us-east-1a --query Subnet.SubnetId)
SUBB=$($A ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.50.2.0/24 --availability-zone us-east-1b --query Subnet.SubnetId)
SGWEB=$($A ec2 create-security-group --group-name tienda-web --description "web" --vpc-id "$VPC" --query GroupId)
SGDB=$($A ec2 create-security-group --group-name tienda-db --description "db" --vpc-id "$VPC" --query GroupId)
q aws ec2 authorize-security-group-ingress --group-id "$SGWEB" --protocol tcp --port 443 --cidr 0.0.0.0/0
q aws ec2 authorize-security-group-ingress --group-id "$SGWEB" --protocol tcp --port 22 --cidr 0.0.0.0/0      # fallo: SSH abierto
q aws ec2 authorize-security-group-ingress --group-id "$SGDB" --protocol tcp --port 5432 --cidr 0.0.0.0/0     # fallo: base abierta

# --- Identidad
q aws iam create-user --user-name deploy
q aws iam attach-user-policy --user-name deploy --policy-arn arn:aws:iam::aws:policy/AdministratorAccess      # fallo: admin
q aws iam create-access-key --user-name deploy                                                                # fallo: llave de larga vida
q aws iam create-role --role-name tienda-api --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
q aws iam attach-role-policy --role-name tienda-api --policy-arn arn:aws:iam::aws:policy/AdministratorAccess  # fallo: rol de instancia con admin
q aws iam create-instance-profile --instance-profile-name tienda-api
q aws iam add-role-to-instance-profile --instance-profile-name tienda-api --role-name tienda-api

# --- Cómputo
AMI=$($A ec2 describe-images --owners amazon --filters "Name=name,Values=al2023-ami-2023*-arm64" --query "Images[0].ImageId")
q aws ec2 run-instances --image-id "$AMI" --instance-type t4g.small --subnet-id "$SUBA" --security-group-ids "$SGWEB" \
  --iam-instance-profile Name=tienda-api --metadata-options HttpTokens=optional \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=tienda-api}]'                              # fallo: IMDSv1
q aws ec2 create-volume --availability-zone us-east-1a --size 50 --volume-type gp2                             # fallo: volumen huérfano

# --- Datos
q aws rds create-db-subnet-group --db-subnet-group-name tienda --db-subnet-group-description tienda --subnet-ids "$SUBA" "$SUBB"
q aws rds create-db-instance --db-instance-identifier tienda-db --db-instance-class db.t4g.micro --engine postgres \
  --master-username tienda --master-user-password 'Tienda123456' --allocated-storage 20 --db-subnet-group-name tienda \
  --vpc-security-group-ids "$SGDB" --publicly-accessible --no-storage-encrypted --backup-retention-period 0   # fallos: pública, sin cifrar, sin respaldos
B=tienda-archivos-$ACC
q aws s3 mb "s3://$B"                                                                                         # fallo: sin versiones
q aws s3api delete-public-access-block --bucket "$B"                                                          # fallo: sin bloqueo de acceso público
echo "factura de ejemplo" | aws s3 cp - "s3://$B/facturas/0001.txt" >/dev/null 2>&1

# --- Secretos
q aws ssm put-parameter --name /tienda/prod/DB_PASSWORD --type String --value 'Tienda123456'                   # fallo: secreto en texto plano
q aws ssm put-parameter --name /tienda/prod/LOG_LEVEL --type String --value info

# --- Observabilidad
q aws logs create-log-group --log-group-name /tienda/api                                                      # fallo: sin retención
# Fallos por ausencia: no hay trail de CloudTrail, ni GuardDuty, ni alarmas, ni presupuesto, ni Access Analyzer.

cat <<MSG

Listo. La cuenta tiene 17 fallos sembrados en seis dominios.
Tu trabajo:
  1. Audítala con los comandos del kit (pestaña Auditoría del curso).
  2. Escribe tres hallazgos con su severidad y evidencia.
  3. Corrígela y comprueba tu avance:  bash labs/emulador/comprobar-cuenta.sh
La solución de referencia está en labs/emulador/corregir-cuenta.sh. Mírala después de intentarlo.
MSG
