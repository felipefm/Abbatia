"""Gera a fixture de testes da precedência das camadas (Brasil/FSSPX) a partir
dos exports do Ordo: para cada dia de 2026-2030, a classe/tipo da celebração
universal e, para cada camada, se o Ordo põe uma festa própria (e qual, pelo
ordoId) ou deixa a universal.

Uso: python3 gerar_fixture.py <dir_exports_ordo> <saida.json>
"""
import json
import sys

ORDO_DIR, OUT = sys.argv[1], sys.argv[2]
days = []
for year in range(2026, 2031):
    uni = {d["date"]: d for d in json.load(open(f"{ORDO_DIR}/universal-{year}.json", encoding="utf-8"))["days"]}
    layers = {
        "brasil": {d["date"]: d for d in json.load(open(f"{ORDO_DIR}/brasil-{year}.json", encoding="utf-8"))["days"]},
        "fsspx": {d["date"]: d for d in json.load(open(f"{ORDO_DIR}/fsspx-{year}.json", encoding="utf-8"))["days"]},
    }
    for iso, u in sorted(uni.items()):
        cel = u["celebration"]
        entry = {"data": iso, "universal": {"classe": int(cel["rank"]), "tipo": cel["kind"]}}
        for layer, by_date in layers.items():
            lc = by_date[iso]["celebration"]
            entry[layer] = lc["id"] if lc.get("source") not in (None, "ecclesia") else None
        days.append(entry)

json.dump({"_meta": {"fonte": "Ordo FSSPX export JSON 2026-2030 (lang=pt)",
                     "descricao": "universal = classe/tipo da celebração no calendário universal; "
                                  "brasil/fsspx = ordoId da festa própria que o Ordo põe no dia, ou null"},
           "dias": days}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(days), "dias;", sum(1 for d in days if d["brasil"]), "com festa do Brasil;",
      sum(1 for d in days if d["fsspx"]), "com festa da FSSPX")
