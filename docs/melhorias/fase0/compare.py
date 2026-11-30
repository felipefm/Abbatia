"""Fase 0 — compara o motor de calendário 1962 do Missalemeum com o Ordo.

Uso: python3 fase0_compare.py <dir_ordo> <url_missalemeum> <saida.md>

Compara, para o ano litúrgico 2026/27 (29/11/2026 a 27/11/2027):
  - classe (1 a 4) e cor da celebração principal: Missalemeum x Ordo universal
  - camadas próprias: o que muda no Ordo com source=brasilia e congregation=fsspx
"""
import json
import sys
import urllib.request
from collections import Counter
from datetime import date, timedelta

ORDO_DIR, MM_URL, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
START, END = date(2026, 11, 29), date(2027, 11, 27)

COLOR_ORDO = {"violaceus": "Roxo", "albus": "Branco", "ruber": "Vermelho", "viridis": "Verde",
              "rosaceus": "Rosa", "roseus": "Rosa", "niger": "Preto"}
COLOR_MM = {"v": "Roxo", "w": "Branco", "r": "Vermelho", "g": "Verde", "p": "Rosa", "b": "Preto"}


def load_ordo(layer):
    days = {}
    for year in (2026, 2027):
        data = json.load(open(f"{ORDO_DIR}/{layer}-{year}.json", encoding="utf-8"))
        for day in data["days"]:
            days[day["date"]] = day
    return days


def load_mm():
    days = {}
    for year in (2026, 2027):
        with urllib.request.urlopen(f"{MM_URL}/en/api/v5/calendar/{year}", timeout=120) as resp:
            for item in json.load(resp):
                days[item["id"]] = item
    return days


def strip_html(text):
    import re
    return re.sub(r"<[^>]+>", "", text or "").replace(" ", " ").strip()


universal, brasil, fsspx = load_ordo("universal"), load_ordo("brasil"), load_ordo("fsspx")
mm = load_mm()

rows, rank_diff, color_diff, both_ok = [], [], [], 0
day = START
while day <= END:
    iso = day.isoformat()
    o, m = universal[iso]["celebration"], mm.get(iso)
    o_rank, o_color = o.get("rank"), COLOR_ORDO.get(o.get("color"), o.get("color"))
    m_rank = str(m["rank"]) if m else None
    m_color = COLOR_MM.get((m["colors"] or ["?"])[0], "?") if m else None
    rank_ok, color_ok = o_rank == m_rank, o_color == m_color
    if rank_ok and color_ok:
        both_ok += 1
    else:
        rows.append((iso, strip_html(o.get("name")), o_rank, o_color, m["title"] if m else "-", m_rank, m_color,
                     "" if rank_ok else "classe", "" if color_ok else "cor"))
        if not rank_ok:
            rank_diff.append(iso)
        if not color_ok:
            color_diff.append(iso)
    day += timedelta(days=1)

total = (END - START).days + 1


def layer_changes(layer):
    changes = []
    day = START
    while day <= END:
        iso = day.isoformat()
        a, b = universal[iso]["celebration"], layer[iso]["celebration"]
        if a.get("id") != b.get("id") or a.get("rank") != b.get("rank"):
            changes.append((iso, strip_html(a.get("name")), a.get("rank"), strip_html(b.get("name")), b.get("rank"),
                            b.get("source")))
        day += timedelta(days=1)
    return changes


br_changes, fs_changes = layer_changes(brasil), layer_changes(fsspx)
sources = Counter(universal[(START + timedelta(days=i)).isoformat()]["celebration"].get("source") for i in range(total))

with open(OUT, "w", encoding="utf-8") as f:
    f.write("# Fase 0 — Missalemeum x Ordo (ano litúrgico 2026/27)\n\n")
    f.write(f"Dias comparados: **{total}** (29/11/2026 a 27/11/2027).\n\n")
    f.write(f"- Classe **e** cor iguais: **{both_ok}** ({both_ok * 100 / total:.1f}%)\n")
    f.write(f"- Classe diferente: {len(rank_diff)} dias\n")
    f.write(f"- Cor diferente: {len(color_diff)} dias\n\n")
    f.write("## Divergências (Ordo universal x Missalemeum)\n\n")
    f.write("| Data | Ordo | cl. | cor | Missalemeum | cl. | cor | difere |\n|---|---|---|---|---|---|---|---|\n")
    for r in rows:
        f.write(f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} | {r[5]} | {r[6]} | {r[7]} {r[8]} |\n")
    for title, changes in (("Brasil (source=brasilia)", br_changes), ("FSSPX (congregation=fsspx)", fs_changes)):
        f.write(f"\n## Camada {title}: dias em que muda a celebração em relação ao universal — {len(changes)}\n\n")
        f.write("| Data | Universal | cl. | Camada | cl. | origem |\n|---|---|---|---|---|---|\n")
        for c in changes:
            f.write(f"| {c[0]} | {c[1]} | {c[2]} | {c[3]} | {c[4]} | {c[5]} |\n")
    f.write(f"\n## Origem das celebrações no universal\n\n{dict(sources)}\n")

print(f"total={total} iguais={both_ok} classe_dif={len(rank_diff)} cor_dif={len(color_diff)} "
      f"brasil_muda={len(br_changes)} fsspx_muda={len(fs_changes)}")
