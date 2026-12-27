#!/usr/bin/env python3
"""Genera docs/emulador/matriz-generada.md a partir de resultados-comandos.json y escenarios.txt."""
import collections, json, pathlib

D = pathlib.Path(__file__).resolve().parents[2] / "docs" / "emulador"
r = json.loads((D / "resultados-comandos.json").read_text())
LABEL = {
    "ok": "Funciona",
    "falta_recurso": "Responde; falta crear el recurso",
    "falta_archivo_o_perfil": "Responde; falta un archivo o perfil local",
    "sin_maquina_real": "La instancia de ejemplo no está en Session Manager",
    "no_implementado": "No implementado",
    "otro_error": "Otro error",
    "error_cliente": "Error de cliente",
    "solo_cliente": "Solo cliente (sin API)",
}
out = ["# Matriz generada: comandos del curso contra AWS Emulator", "",
       "Archivo generado por `scripts/emulador/matriz.py`. No lo edites a mano.", ""]
tot = collections.Counter(x["result"] for x in r)
out += ["## Totales", "", "| Resultado | Comandos |", "|---|---|"]
out += [f"| {LABEL[k]} | {tot[k]} |" for k in LABEL if tot[k]]
out += [f"| **Total** | **{len(r)}** |", ""]
out += ["## Por lección (ejercicios de terminal)", "",
        "| Lección | Comandos `aws` | Funcionan | Piden recurso o archivo | No disponibles |", "|---|---|---|---|---|"]
per = collections.OrderedDict()
for x in r:
    if x["src"] == "terminal":
        per.setdefault(x["lesson"], collections.Counter())[x["result"]] += 1
for k, c in per.items():
    n = sum(c.values())
    need = c["falta_recurso"] + c["falta_archivo_o_perfil"]
    bad = c["no_implementado"] + c["otro_error"] + c["error_cliente"] + c["sin_maquina_real"]
    out.append(f"| {k} | {n} | {c['ok']} | {need} | {bad} |")
out += ["", "## Comandos que no funcionan y por qué", "", "| Origen | Comando | Motivo |", "|---|---|---|"]
for x in r:
    if x["result"] in ("no_implementado", "otro_error", "error_cliente", "sin_maquina_real"):
        cmd = x["cmd"].replace("|", "\\|")
        cmd = cmd[:90] + ("…" if len(cmd) > 90 else "")
        det = x["detail"].replace("|", "\\|").replace("aws: [ERROR]: An error occurred ", "")[:110]
        out.append(f"| {x['lesson']} | `{cmd}` | {det} |")
out += ["", "## Kit de auditoría", "", "| Control | Resultado |", "|---|---|"]
out += [f"| {x['lesson']} | {LABEL[x['result']]} |" for x in r if x["src"] == "audit"]
esc = (D / "escenarios.txt").read_text().splitlines()
out += ["", "## Escenarios de punta a punta (`labs/emulador/verificar.sh`)", "", f"Resultado: `{esc[-1]}`", ""]
sec = None
for line in esc:
    if line.startswith("## "):
        sec = line[3:]
        if sec != "Totales":
            out += ["", f"### {sec}", ""]
    elif " | " in line and sec != "Totales":
        parts = [p.strip() for p in line.split(" | ")]
        mark = {"PASS": "Funciona", "FAIL": "FALLA", "LIMIT": "Límite", "FIXED": "Corregido"}[parts[0]]
        out.append(f"- **{mark}:** {parts[1]}")
(D / "matriz-generada.md").write_text("\n".join(out) + "\n")
print("escrito", D / "matriz-generada.md", len(out), "líneas")
