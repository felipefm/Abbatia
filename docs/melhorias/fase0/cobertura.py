"""Fase 0 — cobertura em português do Divinum Officium nos dias reais do ano.

Uso: python3 fase0_cobertura.py <url_missalemeum> <dir_divinum_officium> <saida.md>

Para cada dia do ano litúrgico 2026/27, pergunta ao Missalemeum qual missa é
celebrada (info.id, ex.: "sancti:12-02:3:r" -> Sancti/12-02.txt) e verifica o
arquivo correspondente em missa/Portugues: completo (tem Intróito, Oração,
Epístola/Lição e Evangelho, diretamente ou por herança "@"), parcial ou ausente.
"""
import json
import os
import re
import sys
import urllib.request
from collections import Counter
from datetime import date, timedelta

MM_URL, DO_DIR, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
START, END = date(2026, 11, 29), date(2027, 11, 27)
KEY_SECTIONS = ["Introitus", "Oratio", "Lectio", "Evangelium"]
MISSA = os.path.join(DO_DIR, "web/www/missa")


def do_path(lang, mm_id):
    kind, name = mm_id.split(":")[:2]
    folder = {"sancti": "Sancti", "tempora": "Tempora", "commune": "Commune", "votive": "Votive"}.get(kind)
    return os.path.join(MISSA, lang, folder, f"{name}.txt") if folder else None


def sections_of(path, seen=None):
    """Seções definidas no arquivo, seguindo a herança "@Pasta/arquivo" do topo e de cada seção."""
    seen = seen or set()
    if not path or path in seen or not os.path.exists(path):
        return set()
    seen.add(path)
    text = open(path, encoding="utf-8", errors="replace").read()
    found = set(re.findall(r"^\[([A-Za-z]+)\]", text, re.M))
    lang_dir = os.path.dirname(os.path.dirname(path))
    for ref in re.findall(r"^@([A-Za-z]+/[^\s:]+)", text, re.M):
        found |= sections_of(os.path.join(lang_dir, ref + ".txt"), seen)
    return found


status, rows = Counter(), []
day = START
while day <= END:
    iso = day.isoformat()
    with urllib.request.urlopen(f"{MM_URL}/en/api/v5/proper/{iso}", timeout=120) as resp:
        info = json.load(resp)[0]["info"]
    mm_id = info["id"]
    pt_path = do_path("Portugues", mm_id)
    if pt_path and os.path.exists(pt_path):
        missing = [s for s in KEY_SECTIONS if s not in sections_of(pt_path)]
        state = "parcial" if missing else "completo"
    else:
        missing, state = KEY_SECTIONS, "ausente"
    status[state] += 1
    rows.append((iso, info["title"], mm_id, state, ", ".join(missing)))
    day += timedelta(days=1)

total = sum(status.values())
with open(OUT, "w", encoding="utf-8") as f:
    f.write("# Fase 0 — Cobertura em português do Divinum Officium (ano litúrgico 2026/27)\n\n")
    for state in ("completo", "parcial", "ausente"):
        f.write(f"- {state}: **{status[state]}** dias ({status[state] * 100 / total:.1f}%)\n")
    f.write("\n| Data | Missa (Missalemeum) | Arquivo DO | PT | Falta |\n|---|---|---|---|---|\n")
    for r in rows:
        if r[3] != "completo":
            f.write(f"| {r[0]} | {r[1]} | `{r[2]}` | {r[3]} | {r[4]} |\n")

print(dict(status), "total", total)
