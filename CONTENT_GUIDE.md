# Guía para escribir lecciones

Cada lección es un archivo `content/<módulo>/<id>.md` (por ejemplo `content/m03/m03-l02.md`).
Los ids, títulos y el alcance de cada lección están en `content/curriculum.yml` (campo `scope`).
Ejemplo completo de referencia: `content/m00/m00-l01.md`.

Valida siempre antes de terminar:

```bash
node scripts/build.mjs --check m03 m04
```

## A quién le escribes

Un desarrollador full-stack (TypeScript, NestJS, React, Prisma, PostgreSQL) que ya usa Docker y ha
desplegado en un VPS, pero no tiene CI/CD de despliegue, IaC ni AWS en serio. Tiene 20–50 USD al mes
para AWS. Quiere llevar sus proyectos a producción y después cobrar consultorías de infraestructura
y seguridad a otros proyectos pequeños. Idioma: español neutro de Latinoamérica, tuteo.

## Estilo

- Directo y concreto. Frases cortas. Sin relleno, sin "en esta lección aprenderemos", sin emojis.
- Empieza por el problema real que resuelve el tema, no por una definición.
- Cada concepto va con un ejemplo ejecutable: comando, archivo de configuración o política completa.
- Explica el porqué de cada decisión y su alternativa más barata. El criterio vale más que la receta.
- Términos técnicos en inglés cuando así se usan en el oficio (security group, pipeline, bucket).
- Cuerpo de 700 a 1200 palabras, sin contar bloques de código. Mínimo absoluto: 350.
- No escribas HTML crudo. No uses títulos `#` de nivel 1: empieza en `##` y usa `###` para subtemas.
- No repitas el título de la lección como primer encabezado.
- Seguridad: solo defensa, auditoría y endurecimiento. Nada de técnicas ofensivas contra terceros.

## Datos y convenciones comunes

- Región por defecto: `us-east-1`. Cuenta de ejemplo: `123456789012`. Proyecto de ejemplo: `acme`.
  Dominio de ejemplo: `ejemplo.com` (`api.ejemplo.com`, `app.ejemplo.com`).
- Stack de ejemplo: monorepo pnpm, API NestJS (puerto 3000), Prisma, PostgreSQL 16+, SPA React + Vite, Node 22.
- Nunca menciones nombres reales de proyectos del alumno. Los casos se llaman
  "Caso A (SaaS de fidelización)", "Caso B (bot conversacional)" y "Caso C (librería de componentes)".
- Precios: siempre aproximados, en USD, región us-east-1, redactados como "alrededor de" y con la
  advertencia de verificar en la calculadora de AWS cuando el número sea central. Referencias orientativas:
  - EC2 t4g.micro ≈ 6 USD/mes, t4g.small ≈ 12, t4g.medium ≈ 25 (on-demand, Linux).
  - IPv4 pública: 0,005 USD/hora ≈ 3,6 USD/mes cada una.
  - EBS gp3: ≈ 0,08 USD/GB-mes.
  - NAT gateway: ≈ 33 USD/mes fijo + 0,045 USD/GB procesado.
  - ALB: ≈ 16–22 USD/mes base más uso.
  - RDS PostgreSQL db.t4g.micro ≈ 12–13 USD/mes + almacenamiento (≈ 0,115 USD/GB-mes gp3); Multi-AZ duplica.
  - Fargate (ARM) 0,25 vCPU / 0,5 GB 24/7 ≈ 7–9 USD/mes.
  - Lightsail: planes desde ≈ 5 USD/mes con IPv4 y transferencia incluida.
  - S3 Standard ≈ 0,023 USD/GB-mes. CloudFront: 1 TB/mes de salida en su capa gratuita permanente.
  - Secrets Manager ≈ 0,40 USD por secreto/mes; SSM Parameter Store estándar: gratis.
  - Route 53 hosted zone: 0,50 USD/mes. ACM (certificados públicos): gratis.
  - Transferencia de datos de salida a internet: primeros 100 GB/mes gratis, luego ≈ 0,09 USD/GB.
  - Cuentas nuevas de AWS (desde julio de 2025) reciben créditos de bienvenida y un plan gratuito
    de hasta 6 meses; no asumas la antigua capa gratuita de 12 meses.
- Herramientas actuales: AWS CLI v2, Terraform ≥ 1.10 (bloqueo de state en S3 con `use_lockfile = true`,
  sin tabla DynamoDB), provider `hashicorp/aws` ~> 6.0, GitHub Actions con OIDC
  (`aws-actions/configure-aws-credentials`), Docker Compose v2 (`docker compose`), IMDSv2.
- Si no estás seguro de un dato (precio exacto, nombre de un flag), dilo de forma general en vez de inventarlo.

## Formato del archivo

```markdown
---
id: m03-l02
title: "Security groups y NACLs"
minutes: 20
summary: "Una frase que diga qué podrá hacer el alumno al terminar."
objectives:
  - "Verbo en infinitivo + resultado observable."
  - "Otro objetivo."
quiz:
  - q: "Pregunta que exige criterio, no memoria."
    options:
      - "Opción plausible"
      - "Opción correcta"
      - "Otra opción plausible"
    answer: 1
    why: "Por qué es la correcta y por qué fallan las demás."
terminal:
  title: "Auditar security groups con la CLI"
  intro: "Contexto del ejercicio en una frase."
  steps:
    - task: "Lista los security groups de la región."
      must: ["aws", "ec2", "describe-security-groups"]
      hint: "El subcomando empieza con describe-."
      solution: "aws ec2 describe-security-groups"
      output: |
        sg-0a1b2c3d  web   Permite 80/443
        sg-0d4e5f6a  db    Permite 5432 desde sg-0a1b2c3d
      explain: "Una frase opcional sobre qué mirar en la salida."
lab:
  title: "Crea el patrón web-app-db"
  cost: "≈ 0 USD si lo destruyes al terminar"
  time: "30 min"
  intro: "Qué vas a construir en tu cuenta real."
  steps:
    - "Paso verificable."
    - "Otro paso."
  cleanup:
    - "Qué borrar para no pagar."
---

Párrafo que abre con el problema.

## Primer tema
...
```

### Reglas del front matter (YAML)

- Pon **todos los textos entre comillas dobles**. Dentro de ellos usa comillas simples o escapa `\"`.
- `answer` es el índice de la opción correcta empezando en 0. Varía la posición de la correcta.
- `quiz`: de 3 a 5 preguntas, de 3 a 4 opciones. Preguntas de escenario ("tu API responde 502 después de…").
  Las opciones incorrectas deben ser errores que la gente comete de verdad. `why` siempre explica.
- `terminal` (opcional, úsalo en toda lección donde se practiquen comandos): de 3 a 6 pasos.
  - `must`: fragmentos que el comando debe contener (sin distinguir mayúsculas). Usa pocos y esenciales
    para aceptar variantes válidas, por ejemplo `["docker", "build", "-t"]`.
  - `any` (opcional): basta con que aparezca uno, por ejemplo `["--region", "aws_region"]`.
  - `solution`: un comando en una sola línea que cumple `must` (el build lo comprueba).
  - `output`: salida simulada realista y corta (bloque `|`). Puede ir vacío con `""`. Si la primera
    línea de la salida empieza con espacios (tablas de psql), usa `|2` en vez de `|`.
  - Los pasos forman una secuencia con sentido (diagnosticar, cambiar, verificar).
- `lab` (opcional, úsalo cuando el tema se pueda practicar en una cuenta real): pasos verificables,
  costo estimado y limpieza. Los labs deben caber en el presupuesto del alumno.
- Texto en `q`, `options`, `why`, `task`, `intro`, pasos de lab: admite Markdown en línea (`código`, **negrita**).

### Cuerpo en Markdown

- Bloques de código con lenguaje: `bash`, `yaml`, `json`, `hcl`, `dockerfile`, `nginx`, `sql`, `ts`, `ini`, `text`.
- Diagramas: bloque con lenguaje `diagram`, dibujados con caracteres de caja, máximo 68 columnas:

  ````markdown
  ```diagram
  Internet ──► CloudFront ──► S3 (SPA)
                   │
                   └──► Caddy :443 ──► API :3000 ──► PostgreSQL :5432
  ```
  ````

- Tablas para comparar opciones (costo, esfuerzo, cuándo usar). Máximo 5 columnas.
- Avisos con la sintaxis de GitHub. Tipos disponibles:

  ```markdown
  > [!TIP]
  > Atajo o buena práctica.

  > [!WARNING]
  > Error común o riesgo.

  > [!CAUTION]
  > Acción destructiva o que puede costar dinero o exponer datos.

  > [!COSTO]
  > Qué cuesta y cómo abaratarlo.

  > [!CONSULTOR]
  > Cómo aparece esto en una auditoría: qué revisar en el cliente y cómo redactar el hallazgo.

  > [!CASO]
  > Cómo aplica a los casos A, B o C del curso.
  ```

  Usa `[!CONSULTOR]` al menos una vez por lección cuando el tema sea auditable: es el hilo que
  conecta el curso con el objetivo de cobrar consultorías.

- Cierra cada lección con una sección `## Resumen` de 3 a 5 viñetas.

## Los tres casos del curso (para avisos `[!CASO]`)

- **Caso A (SaaS de fidelización):** API NestJS con Prisma y PostgreSQL, dos SPAs React + Vite
  (panel del comercio como PWA y tarjeta web del cliente), archivos de marca en S3 con URLs prefirmadas,
  correo transaccional por SMTP (enlaces mágicos), login de comercios con OIDC. Hoy solo tiene CI de verificación.
- **Caso B (bot conversacional):** API NestJS que recibe webhooks de una plataforma de mensajería,
  llama a un LLM externo de pago por uso, corre tareas programadas, guarda en PostgreSQL y tiene un
  dashboard Next.js. Autenticación con JWT y API keys por comercio. Hoy no tiene CI ni Dockerfile.
- **Caso C (librería de componentes):** monorepo de librería React publicada en npm con Storybook.
  Ya tiene CI y release automatizado; necesita hosting estático para la documentación.

## Labs locales con AWS Emulator

Las lecciones que tocan AWS declaran en `content/emulador.yml` qué se puede practicar con el
emulador local. No va en el front matter de la lección: está en un solo archivo porque el emulador
cambia a menudo y así se actualiza de una vez.

```yaml
m05-l03:
  nivel: "completo"            # completo | parcial | no
  nota: "Qué hace y qué no hace el emulador en este tema."
  lab:                         # obligatorio salvo con nivel "no"
    title: "Bucket privado con URL prefirmada"
    time: "20 min"
    intro: "Opcional."
    steps:
      - >-
        Texto del paso con su comando: `aws s3 mb s3://lab-marca`.
```

Reglas:

- Los pasos se ejecutan en orden en la misma terminal. Guarda los ids en variables de shell
  (`VPC=$(aws ec2 create-vpc ...)`) y úsalas después: así el lab se puede copiar y pegar.
- Cada comando va entre comillas invertidas y debe poder ejecutarse tal cual. Sin marcadores del
  tipo `TU_BUCKET`.
- Un paso cuyo texto dice "debe fallar" contiene solo comandos que tienen que terminar en error.
- Usa nombres con prefijo `lab-` y distintos de los de otros labs: todos se prueban sobre el mismo
  emulador.
- La cuenta del emulador es `000000000000`.
- La `nota` dice con franqueza qué no cubre el emulador. La interfaz la muestra junto al lab.

`scripts/emulador/probar-labs.py` ejecuta contra el emulador todos los comandos de estos labs y
falla si alguno no se comporta como dice el paso. El workflow `emulador` lo corre cada semana y en
cada pull request que toque estos archivos.

Los pasos de `terminal` que funcionan tal cual en el emulador se marcan solos: el build cruza cada
`solution` con `docs/emulador/resultados-comandos.json`.
