# Apunta la CLI de AWS y los SDK al emulador local en vez de a AWS.
# Uso:  . labs/emulador/emu-env.sh        (con el emulador ya arrancado)
# Son las variables de la guía oficial: https://docs.aws.amazon.com/emulator/latest/userguide/point-sdk-to-emulator.html
# Para volver a tu cuenta real, abre otra terminal: estas variables solo viven en esta.
EMU_PORT="${EMULATOR_DATA_PORT:-9297}"
EMU_HOME="$HOME/.aws/emulator/$EMU_PORT"
if [ ! -f "$EMU_HOME/ca.pem" ]; then
  echo "No encuentro $EMU_HOME/ca.pem. Arranca primero el emulador: aws-emulator --telemetry off" >&2
  return 1 2>/dev/null || exit 1
fi
export AWS_CONFIG_FILE="$EMU_HOME/config"
export AWS_SHARED_CREDENTIALS_FILE="$EMU_HOME/emulator_credentials"
export AWS_CA_BUNDLE="$EMU_HOME/ca.pem"
export AWS_ENDPOINT_URL="https://127.0.0.1:$EMU_PORT"
export AWS_REGION=us-east-1
export AWS_DEFAULT_REGION=us-east-1
# Evita que el SDK pida credenciales reales al servicio de metadatos y que cambie el nombre del host.
export AWS_EC2_METADATA_DISABLED=true
export AWS_DISABLE_HOST_PREFIX_INJECTION=true
export AWS_PAGER=""
export NO_PROXY="127.0.0.1,localhost${NO_PROXY:+,$NO_PROXY}"
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_PROFILE
echo "CLI apuntando al emulador ($AWS_ENDPOINT_URL). Cuenta: $(aws sts get-caller-identity --query Account --output text 2>/dev/null || echo 'sin respuesta')"
