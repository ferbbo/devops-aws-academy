#!/usr/bin/env bash
# Comprueba cuántos de los fallos sembrados siguen abiertos. Solo lee; no cambia nada.
# Uso:  . labs/emulador/emu-env.sh && bash labs/emulador/comprobar-cuenta.sh
set -u
: "${AWS_ENDPOINT_URL:?Carga primero labs/emulador/emu-env.sh}"
ACC=$(aws sts get-caller-identity --query Account --output text)
A="aws --output text"
OK=0; PEND=0
ok() { OK=$((OK+1)); printf "  corregido  %-12s %s\n" "$1" "$2"; }
pend() { PEND=$((PEND+1)); printf "  PENDIENTE  %-12s %s\n" "$1" "$2"; }
# t "control" "descripción" comando...  -> corregido si el comando termina en 0
t() { local id="$1" d="$2"; shift 2; if "$@" >/dev/null 2>&1; then ok "$id" "$d"; else pend "$id" "$d"; fi; }
empty() { [ -z "$("$@" 2>/dev/null | tr -d '[:space:]' | sed 's/^None$//')" ]; }
has() { local pat="$1"; shift; "$@" 2>/dev/null | grep -qE -- "$pat"; }
B=tienda-archivos-$ACC

echo "Estado de la cuenta sembrada:"
t net-ssh "Ningún security group expone el puerto 22 a internet" empty $A ec2 describe-security-groups --filters Name=ip-permission.cidr,Values=0.0.0.0/0 Name=ip-permission.from-port,Values=22 --query "SecurityGroups[].GroupId"
t net-sgref "La base solo acepta 5432 desde el security group de la aplicación" empty $A ec2 describe-security-groups --filters Name=ip-permission.cidr,Values=0.0.0.0/0 Name=ip-permission.from-port,Values=5432 --query "SecurityGroups[].GroupId"
t iam-admin "Nadie más que el usuario del emulador tiene AdministratorAccess" empty $A iam list-entities-for-policy --policy-arn arn:aws:iam::aws:policy/AdministratorAccess --query "[PolicyUsers[?UserName!='emulator'].UserName,PolicyRoles[].RoleName][]"
t iam-keys "El usuario deploy no tiene llaves activas" empty $A iam list-access-keys --user-name deploy --query "AccessKeyMetadata[?Status=='Active'].AccessKeyId"
t iam-analyzer "IAM Access Analyzer está creado" has 'arn' $A accessanalyzer list-analyzers --query "analyzers[].arn"
t comp-imds "Todas las instancias exigen IMDSv2" empty $A ec2 describe-instances --query "Reservations[].Instances[?MetadataOptions.HttpTokens!='required' && State.Name!='terminated'].InstanceId"
t cost-waste "No hay volúmenes sin adjuntar" empty $A ec2 describe-volumes --filters Name=status,Values=available --query "Volumes[].VolumeId"
t net-db "La base de datos no es pública" has '^False$' $A rds describe-db-instances --db-instance-identifier tienda-db --query "DBInstances[0].PubliclyAccessible"
t data-backup "La base tiene 7 días o más de respaldos" has '^([7-9]|[1-3][0-9])$' $A rds describe-db-instances --db-instance-identifier tienda-db --query "DBInstances[0].BackupRetentionPeriod"
t data-encrypt "Existe un plan para cifrar la base (snapshot cifrado tienda-db-cifrado)" has 'True' $A rds describe-db-snapshots --db-snapshot-identifier tienda-db-cifrado --query "DBSnapshots[0].Encrypted"
t data-version "El bucket de archivos tiene versiones" has 'Enabled' $A s3api get-bucket-versioning --bucket "$B" --query Status
t data-s3 "El bucket bloquea todo acceso público" has '^True$' $A s3api get-public-access-block --bucket "$B" --query "PublicAccessBlockConfiguration.RestrictPublicBuckets"
t sec-store "La contraseña de la base está en un SecureString" has 'SecureString' $A ssm describe-parameters --parameter-filters Key=Name,Values=/tienda/prod/DB_PASSWORD --query "Parameters[0].Type"
t obs-logs "El grupo de logs tiene retención definida" has '^[0-9]+$' $A logs describe-log-groups --log-group-name-prefix /tienda/api --query "logGroups[0].retentionInDays"
t obs-trail "Hay un trail multi-región de CloudTrail" has 'True' $A cloudtrail describe-trails --query "trailList[].IsMultiRegionTrail"
t obs-guard "GuardDuty está activo" has '[a-f0-9]{32}' $A guardduty list-detectors --query "DetectorIds"
t obs-alarms "Hay al menos una alarma con acción de notificación" has 'arn:aws:sns' $A cloudwatch describe-alarms --query "MetricAlarms[].AlarmActions[]"

echo
echo "Corregidos: $OK de $((OK+PEND))"
[ "$PEND" -eq 0 ] && echo "Cuenta limpia. Ahora repite la auditoría en un proyecto real con autorización."
exit 0
