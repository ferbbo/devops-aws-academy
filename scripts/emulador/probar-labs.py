#!/usr/bin/env python3
"""Ejecuta contra el emulador los comandos de los labs locales de content/emulador.yml.

Uso (con el emulador recién arrancado y las variables de emu-env.sh cargadas):
    python3 scripts/emulador/probar-labs.py [m02-l04 m05-l02 ...]

Cada lab corre en su propio proceso de bash, desde la raíz del repositorio, con los comandos en
el orden en que aparecen. Un paso cuyo texto dice "debe fallar" espera que sus comandos fallen.
"""
import os, pathlib, re, subprocess, sys, tempfile
import yaml

ROOT = pathlib.Path(__file__).resolve().parents[2]
data = yaml.safe_load((ROOT / "content" / "emulador.yml").read_text())
only = set(sys.argv[1:])
CMD = re.compile(r"^(aws|psql|pg_dump|curl|terraform|bash|cd|mkdir|echo|printf|python3|cp|rm|cat|sleep|export|unset|PGPASSWORD=|[A-Z_][A-Z0-9_]*=|[a-z_]+\(\) \{)")
if not os.environ.get("AWS_ENDPOINT_URL", "").startswith("https://127.0.0.1"):
    sys.exit("Carga primero labs/emulador/emu-env.sh")

total_ok = total_bad = 0
failed_labs = []
for lid, entry in data.items():
    lab = entry.get("lab")
    if not lab or (only and lid not in only):
        continue
    funcs = set()
    lines = ["set +e", "export CHECKPOINT_DISABLE=1 TF_IN_AUTOMATION=1"]
    expected = {}
    n = 0
    for si, step in enumerate(lab["steps"]):
        must_fail = "debe fallar" in step
        for span in re.findall(r"`([^`]+)`", step):
            m = re.match(r"^([a-z_]+)\(\) \{", span)
            if m:
                funcs.add(m.group(1))
            first = span.split()[0] if span.split() else ""
            if not (CMD.match(span) or first in funcs):
                continue
            n += 1
            expected[n] = (si + 1, must_fail, span)
            lines.append(span)
            lines.append(f'echo "@@RC {n} $?"')
    if n == 0:
        print(f"{lid}: sin comandos ejecutables")
        continue
    with tempfile.NamedTemporaryFile("w", suffix=".sh", delete=False) as f:
        f.write("\n".join(lines) + "\n")
    try:
        p = subprocess.run(["bash", f.name], cwd=ROOT, capture_output=True, text=True, timeout=900)
        out = p.stdout + "\n" + p.stderr
    except subprocess.TimeoutExpired as e:
        out = (e.stdout or b"").decode() if isinstance(e.stdout, bytes) else (e.stdout or "")
        out += "\n@@TIMEOUT"
    os.unlink(f.name)
    rcs = {int(a): int(b) for a, b in re.findall(r"@@RC (\d+) (\d+)", out)}
    bad = []
    for i, (step_no, must_fail, span) in expected.items():
        rc = rcs.get(i)
        good = rc is not None and ((rc != 0) if must_fail else (rc == 0))
        if good:
            total_ok += 1
        else:
            total_bad += 1
            bad.append((step_no, must_fail, rc, span))
    print(f"{lid}: {n - len(bad)}/{n} comandos como se esperaba" + ("" if not bad else "  <-- REVISAR"))
    for step_no, must_fail, rc, span in bad:
        print(f"    paso {step_no} ({'debía fallar' if must_fail else 'debía funcionar'}, rc={rc}): {span[:150]}")
    if bad:
        failed_labs.append(lid)
        tail = [l for l in out.splitlines() if l.strip() and not l.startswith("@@RC")][-6:]
        for l in tail:
            print("      | " + l[:200])
print(f"\nTotal: {total_ok} bien, {total_bad} a revisar. Labs con problemas: {', '.join(failed_labs) or 'ninguno'}")
sys.exit(1 if total_bad else 0)
