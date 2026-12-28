# Infraestructura de ejemplo del módulo 9, preparada para aplicarse contra AWS Emulator
# (-var emulador=true) o contra una cuenta real (sin esa variable).
#
# No incluye buckets de S3: contra el emulador, el provider se queda reintentando una llamada a
# S3 Control que no llega a él. Crea los buckets con la CLI o añade aws_s3_bucket solo para AWS.

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

variable "emulador" {
  type        = bool
  default     = false
  description = "true cuando se aplica contra AWS Emulator en local."
}

variable "project" {
  type        = string
  default     = "acme"
  description = "Prefijo de todos los recursos."
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,20}$", var.project))
    error_message = "Usa de 3 a 21 caracteres: minúsculas, números y guiones, empezando por letra."
  }
}

provider "aws" {
  region = "us-east-1"

  # Con un endpoint local, S3 se direcciona por ruta y no por subdominio del bucket.
  s3_use_path_style = var.emulador

  default_tags {
    tags = {
      Project     = var.project
      Environment = "lab"
      ManagedBy   = "terraform"
    }
  }
}

data "aws_caller_identity" "current" {}

# --- Red mínima: una subnet pública
resource "aws_vpc" "main" {
  cidr_block           = "10.20.0.0/16"
  enable_dns_hostnames = true
  tags                 = { Name = "${var.project}-lab" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
}

resource "aws_subnet" "public" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.20.1.0/24"
  availability_zone       = "us-east-1a"
  map_public_ip_on_launch = true
  tags                    = { Name = "${var.project}-public-a" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# --- Security group: solo HTTPS de entrada. Sin puerto 22: el acceso es por Session Manager.
resource "aws_security_group" "web" {
  name        = "${var.project}-web"
  description = "HTTPS desde internet"
  vpc_id      = aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "https" {
  security_group_id = aws_security_group.web.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
}

resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.web.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

# --- Identidad de la instancia: Session Manager y lectura de sus parámetros
resource "aws_iam_role" "api" {
  name = "${var.project}-api"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "ssm" {
  role       = aws_iam_role.api.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_role_policy" "parametros" {
  name = "parametros"
  role = aws_iam_role.api.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["ssm:GetParameter", "ssm:GetParametersByPath"]
      Resource = "arn:aws:ssm:us-east-1:${data.aws_caller_identity.current.account_id}:parameter/${var.project}/lab/*"
    }]
  })
}

resource "aws_iam_instance_profile" "api" {
  name = "${var.project}-api"
  role = aws_iam_role.api.name
}

resource "aws_ssm_parameter" "log_level" {
  name  = "/${var.project}/lab/LOG_LEVEL"
  type  = "String"
  value = "info"
}

# --- Instancia
data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]
  filter {
    name   = "name"
    values = ["al2023-ami-2023*-arm64"]
  }
}

resource "aws_instance" "api" {
  ami                    = data.aws_ami.al2023.id
  instance_type          = "t4g.small"
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.web.id]
  iam_instance_profile   = aws_iam_instance_profile.api.name

  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 20
    encrypted   = true
  }

  tags = { Name = "${var.project}-api" }
}

output "instance_id" {
  value = aws_instance.api.id
}

output "security_group_id" {
  value = aws_security_group.web.id
}

output "rol" {
  value = aws_iam_role.api.arn
}
