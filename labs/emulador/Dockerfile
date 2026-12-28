# Imagen de AWS Emulator. Es el Dockerfile de la guía oficial, con la URL del paquete como argumento
# para poder fijar otra versión: https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html
# AWS no publica una imagen: cada quien construye la suya.
FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal
ARG EMULATOR_PKG_BASE="https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest"
RUN curl -fsSL "${EMULATOR_PKG_BASE}/aws-emulator-$(uname -m).rpm" -o /tmp/aws-emulator.rpm \
 && rpm -i /tmp/aws-emulator.rpm && rm /tmp/aws-emulator.rpm \
 && mkdir -p /home/emulator && chown 1000 /home/emulator
USER 1000
ENV HOME=/home/emulator EMULATOR_BIND_ADDRESS=0.0.0.0
ENTRYPOINT ["aws-emulator"]
