#!/usr/bin/env python3
"""Ejecuta cada comando `aws` del curso contra el emulador y clasifica el resultado.

Uso: run-commands.py commands.json resultado.json
Requiere las variables de entorno que apuntan la CLI al emulador (ver emu-env.sh).
"""
import json, os, re, subprocess, sys

cmds = json.load(open(sys.argv[1]))
SKIP = re.compile(r"^aws\s+(configure|sso\s+login|--version)")


def classify(code, out, err):
    text = (err or "") + (out or "")
    if code == 0:
        return "ok"
    if re.search(r"NotImplemented|\(501\)|not implemented", text, re.I):
        return "no_implementado"
    if re.search(r"NotFound|NoSuch|does not exist|not found|InvalidParameterValue|Invalid.*\.NotFound|ResourceNotFound|InvalidInstanceId|DBInstanceNotFound|cannot be found|InvalidVpcID|InvalidGroup|InvalidSubnet|NoSuchEntity|InvalidRouteTableID|TargetGroupNotFound|LoadBalancerNotFound|ClusterNotFound|RepositoryNotFound|ParameterNotFound|InvalidNatGatewayID|NoSuchHostedZone|NoSuchBucket|NoSuchDistribution|DetectorNotFound|BadRequestException.*detector|InvalidInput|ValidationError|ValidationException|InvalidAMIID|Malformed|InvalidTargetInstance|AccessDenied", text):
        return "falta_recurso"
    if re.search(r"Unable to load paramfile|No such file or directory|config profile .* could not be found", text):
        return "falta_archivo_o_perfil"
    if re.search(r"TargetNotConnected", text):
        return "sin_maquina_real"
    if re.search(r"Unknown options|usage: aws|Invalid choice|Parameter validation failed|the following arguments are required|Error parsing parameter|Could not connect|expected one argument", text):
        return "error_cliente"
    return "otro_error"


results = []
for c in cmds:
    cmd = c["cmd"]
    if SKIP.match(cmd):
        results.append({**c, "result": "solo_cliente", "detail": ""})
        continue
    try:
        p = subprocess.run(["bash", "-c", cmd], capture_output=True, text=True, timeout=40, env=os.environ)
        code, out, err = p.returncode, p.stdout, p.stderr
    except subprocess.TimeoutExpired:
        code, out, err = 124, "", "timeout"
    r = "timeout" if code == 124 else classify(code, out, err)
    detail = (err.strip().splitlines() or [""])[-1][:240] if code else ""
    results.append({**c, "result": r, "detail": detail})

json.dump(results, open(sys.argv[2], "w"), indent=1, ensure_ascii=False)
tot = {}
for r in results:
    tot[r["result"]] = tot.get(r["result"], 0) + 1
print("total", len(results), tot)
