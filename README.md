# DevOps AWS Academy

Curso interactivo en español para aprender DevOps y seguridad en AWS de punta a punta: desde un
servidor de 5 USD hasta alta disponibilidad, y cómo convertir ese conocimiento en consultoría.

**Curso en vivo:** https://ferbbo.github.io/devops-aws-academy/

## Qué incluye

- **79 lecciones en 17 módulos**, organizadas en cinco fases: fundamentos, AWS núcleo, automatización,
  seguridad, y escalado con casos prácticos y consultoría.
- **Quizzes de escenario** en cada lección, con la explicación de cada respuesta.
- **Terminal simulada**: ejercicios de `aws`, `docker`, `terraform`, `git` y diagnóstico de Linux que
  validan lo que escribes sin gastar en AWS.
- **Labs** para tu cuenta real, con costo estimado y pasos de limpieza.
- **36 labs con versión local**, sin cuenta de AWS, sobre el emulador oficial
  [AWS Emulator](https://github.com/aws/aws-emulator). Cada lección indica si el emulador la cubre
  entera, en parte o si exige cuenta real. Todos sus comandos se ejecutan contra el emulador en CI.
- **Selector de arquitectura**: seis preguntas sobre un proyecto y obtienes la etapa recomendada, sus
  componentes y el costo mensual desglosado.
- **Kit de auditoría**: 51 controles con severidad y comando de verificación, puntaje por dominio y
  borrador del informe en Markdown.

El progreso se guarda en el navegador (`localStorage`). No hay backend, cuentas ni analítica.

## La idea central: la escalera de infraestructura

| Etapa | Qué es | Costo aproximado |
|---|---|---|
| 0 | Un servidor con todo dentro | 5–10 USD/mes |
| 1 | Servidor más borde administrado (S3, CloudFront, OIDC) | 15–25 USD/mes |
| 2 | Base de datos administrada (RDS), Terraform, alarmas | 35–60 USD/mes |
| 3 | Alta disponibilidad (Fargate, ALB, Multi-AZ) | 90–160 USD/mes |
| 4 | Plataforma (varias cuentas, réplicas, caché) | 300+ USD/mes |

Todo el curso enseña a ubicar un proyecto en la etapa correcta y a subirlo cuando hay una señal
medible que lo justifique.

## Practicar sin cuenta de AWS

Necesitas Docker y AWS CLI v2.

```bash
bash labs/emulador/arrancar.sh
```

```bash
. labs/emulador/emu-env.sh
```

El emulador arranca sin telemetría y solo en `127.0.0.1`. Qué cubre y qué no, medido contra los
comandos y labs del curso: [`docs/emulador/COMPATIBILIDAD.md`](docs/emulador/COMPATIBILIDAD.md).
El kit completo, con una cuenta sembrada de fallos para practicar auditorías, está en
[`labs/emulador/`](labs/emulador/README.md).

Lo que funciona en el emulador se confirma después en una cuenta real: AWS advierte que no debe
usarse para probar seguridad.

## Desarrollo local

Requiere Node 22.

```bash
npm ci
```

```bash
npm run build
```

Abre `dist/index.html` en el navegador; funciona sin servidor. Para solo validar el contenido:

```bash
npm run check
```

## Estructura

```text
content/
  curriculum.yml        Fuente de verdad: fases, módulos, lecciones y alcance de cada una
  m00/ … m16/           Una lección por archivo Markdown con front matter (quiz, terminal, lab)
  emulador.yml          Nivel de cobertura y lab local de cada lección con AWS Emulator
src/                    Interfaz: HTML, CSS y JavaScript sin dependencias en tiempo de ejecución
labs/emulador/          Kit del emulador: arrancar, verificar, cuenta sembrada, ejemplos
docs/emulador/          Medición del curso contra el emulador y matriz de compatibilidad
scripts/emulador/       Herramientas que ejecutan los comandos del curso contra el emulador
scripts/build.mjs       Valida el contenido y genera dist/
CONTENT_GUIDE.md        Formato y estilo para escribir o corregir lecciones
.github/workflows/      Publicación en GitHub Pages y medición semanal contra el emulador
```

El build falla si una lección no cumple el formato: preguntas sin respuesta válida, pasos de
terminal cuya solución no pasa su propia validación, YAML inválido o archivos fuera del currículo.

## Agregar o corregir una lección

1. Edita el archivo en `content/<módulo>/<id>.md` siguiendo `CONTENT_GUIDE.md`.
2. Si es una lección nueva, agrégala primero a `content/curriculum.yml`.
3. Ejecuta `npm run check` y abre un pull request.

## Avisos

- **Precios:** todas las cifras son aproximadas, en USD y para `us-east-1`. Verifica en la
  [calculadora de AWS](https://calculator.aws/) antes de tomar decisiones o cotizar a un cliente.
- **Seguridad:** el curso cubre defensa, endurecimiento y auditoría. Los comandos de auditoría se
  ejecutan solo sobre sistemas propios o con autorización escrita del dueño.
- **Casos prácticos:** están basados en proyectos reales y anonimizados.
- El contenido no es asesoría legal; las plantillas de contrato y autorización debe revisarlas un abogado.
