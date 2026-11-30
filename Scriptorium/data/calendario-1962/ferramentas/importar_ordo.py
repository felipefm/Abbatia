"""Importação ÚNICA de dados factuais do Ordo FSSPX para o calendário de 1962.

Uso:
    python3 importar_ordo.py <dir_exports_ordo> <url_missalemeum> <dir_saida> <ano_ini> <ano_fim>

Gera em <dir_saida>:
  - nomes-pt.json   identificador da missa no Divinum Officium/Missalemeum
                    (ex.: "sancti:12-02", "tempora:Adv1-3") -> nome em português
                    segundo o Ordo (nome, título, genitivo), casando os dois
                    dia a dia em vários anos (cobre festas móveis e impedidas).
  - camadas.json    festas próprias das camadas "brasil" (source=brasilia) e
                    "fsspx" (congregation=fsspx): data MM-DD, nome, classe, cor,
                    tipo, origem e o que elas substituem no universal.
  - PROVENIENCIA.md de onde veio cada coisa e como gerar de novo.

Por que existe: a decisão (docs/melhorias/05, Fase 0) é NÃO depender da API do
Ordo em tempo de execução. Estas listas factuais curtas são importadas uma vez
e versionadas; se o Ordo sair do ar, o Oratorium continua com elas.
"""
import json
import re
import sys
import urllib.request
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone

ORDO_DIR, MM_URL, OUT_DIR = sys.argv[1], sys.argv[2], sys.argv[3]
YEAR_FROM, YEAR_TO = int(sys.argv[4]), int(sys.argv[5])
YEARS = range(YEAR_FROM, YEAR_TO + 1)

COLOR = {"violaceus": "Roxo", "albus": "Branco", "ruber": "Vermelho", "viridis": "Verde",
         "roseus": "Rosa", "rosaceus": "Rosa", "niger": "Preto"}


def split_name(html):
    """'S.&nbsp;Saturnino <span class="lit-titulus">Mártir</span>' -> ('S. Saturnino', 'Mártir')."""
    html = (html or "").replace(" ", " ").replace("&nbsp;", " ")
    titulus = re.findall(r'<span class="lit-titulus">(.*?)</span>', html)
    base = re.sub(r'<span class="lit-titulus">.*?</span>', "", html)
    clean = lambda t: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", t)).strip()
    return clean(base), clean(" ".join(titulus)) or None


def easter(year):
    """Páscoa (calendário gregoriano), algoritmo de Meeus/Jones/Butcher."""
    a, b, c = year % 19, year // 100, year % 100
    d, e = b // 4, b % 4
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    month = (h + l - 7 * m + 114) // 31
    day = ((h + l - 7 * m + 114) % 31) + 1
    return date(year, month, day)


def ordo_days(layer):
    days = {}
    for year in YEARS:
        for d in json.load(open(f"{ORDO_DIR}/{layer}-{year}.json", encoding="utf-8"))["days"]:
            days[d["date"]] = d
    return days


def short_id(mm_id):
    return ":".join(mm_id.split(":")[:2])


SECONDARY = {}  # data -> ([(id, título en) das comemorações], [(id, título en) das missas impedidas])


def mm_main_ids():
    """data -> id da missa principal no Missalemeum ("sancti:12-02"), via /proper/{data}.
    Guarda também, em SECONDARY, as comemorações e as missas impedidas do dia."""
    ids = {}
    day, end = date(YEAR_FROM, 1, 1), date(YEAR_TO, 12, 31)
    while day <= end:
        with urllib.request.urlopen(f"{MM_URL}/en/api/v5/proper/{day.isoformat()}", timeout=120) as resp:
            info = json.load(resp)[0]["info"]
        ids[day.isoformat()] = (short_id(info["id"]), info["title"])
        SECONDARY[day.isoformat()] = (
            [(short_id(c["id"]), c["title"]) for c in info.get("commemorations") or []],
            [(short_id(c["id"]), c["title"]) for c in info.get("displaced") or []],
        )
        day += timedelta(days=1)
    return ids


universal, brasil, fsspx = ordo_days("universal"), ordo_days("brasil"), ordo_days("fsspx")
mm = mm_main_ids()

# 1) nomes das MISSAS: casa o id do Missalemeum com o nome do Ordo no mesmo
# dia — mas só nos dias em que a missa é celebrada como ela mesma (domingo,
# festa, vigília). No missal de 1962 as férias repetem a missa do domingo
# anterior ("tempora:Adv1-0" é a missa do 1.º Domingo do Advento E da
# "Terça-feira depois do 1.º Domingo do Advento"): o nome do DIA de féria sai
# de uma regra (ver regras_do_dia abaixo), não da tabela.
OWN_KINDS = {"dominica", "festum", "vigilia"}
candidates, fallback = defaultdict(Counter), defaultdict(Counter)
english = {}
for iso, (mm_id, mm_title) in mm.items():
    cel = universal[iso]["celebration"]
    nome, titulo = split_name(cel.get("name"))
    genitivo, _ = split_name(cel.get("genitive"))
    (candidates if cel.get("kind") in OWN_KINDS else fallback)[mm_id][(nome, titulo, genitivo)] += 1
    english[mm_id] = mm_title

# Comemorações e missas impedidas: casadas com as listas do Ordo no mesmo dia,
# por posição, só quando as duas listas têm o mesmo tamanho (senão a ordem não
# é confiável). Servem apenas para ids que nunca aparecem como missa principal
# (ex.: S. Saturnino, sempre comemorado/impedido pelo 1.º Domingo do Advento).
secondary = defaultdict(Counter)
for iso, (mm_comms, mm_displaced) in SECONDARY.items():
    day_ordo = universal[iso]
    for mm_list, ordo_list in ((mm_comms, day_ordo.get("commemorations") or []),
                               (mm_displaced, day_ordo.get("impeded") or [])):
        if not mm_list or len(mm_list) != len(ordo_list):
            continue
        for (mm_id, mm_title), item in zip(mm_list, ordo_list):
            nome, titulo = split_name(item.get("name"))
            genitivo, _ = split_name(item.get("genitive"))
            secondary[mm_id][(nome, titulo, genitivo)] += 1
            english.setdefault(mm_id, mm_title)


def normalize_mass_name(text):
    """Ajustes de consistência: "(Transferido)" é do DIA, não da missa; e o Ordo
    escreve "Terceiro Domingo…" só nesse domingo (os outros e as férias usam "3.º")."""
    if not text:
        return text
    text = text.replace(" (Transferido)", "")
    return re.sub(r"\bTerceiro Domingo\b", "3.º Domingo", text)


nomes, conflitos = {}, {}
for mm_id in sorted(set(candidates) | set(fallback) | set(secondary)):
    counter = candidates.get(mm_id) or fallback.get(mm_id) or secondary[mm_id]
    (nome, titulo, genitivo), _ = counter.most_common(1)[0]
    nome, genitivo = normalize_mass_name(nome), normalize_mass_name(genitivo)
    nomes[mm_id] = {"nome": nome, "titulo": titulo, "genitivo": genitivo, "en": english[mm_id],
                    # True = nunca é a missa própria de um domingo/festa (féria com missa
                    # própria, ou só aparece como comemoração). A regra do nome do dia de
                    # féria ("X depois do domingo") só vale para missas de domingo.
                    "soEmFerias": mm_id not in candidates,
                    "origem": "principal" if (mm_id in candidates or mm_id in fallback) else "comemoracao"}
    if len(counter) > 1:
        conflitos[mm_id] = [{"nome": n, "titulo": t, "dias": c} for (n, t, _), c in counter.most_common()]

# 1b) nomes dos DIAS de féria: regra, validada contra o Ordo em todos os anos.
WEEKDAYS = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"]
MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro",
          "novembro", "dezembro"]


def predicted_day_name(iso, mm_id, kind):
    d = date.fromisoformat(iso)
    if kind == "octava" and d.month == 12:
        return f"{d.day} de dezembro na Oitava do Natal"
    if kind == "feria" and mm_id in ("sancti:01-01", "sancti:01-06"):
        return f"{d.day} de {MONTHS[d.month - 1]}"
    entry = nomes.get(mm_id)
    if not entry:
        return None
    weekday, name = WEEKDAYS[d.weekday()], entry["nome"]
    if mm_id.startswith("tempora:") and not entry["soEmFerias"]:
        # Missa do DOMINGO repetida na féria da semana.
        return f"{weekday} depois do {name}"
    first = name.split(" ")[0]
    if first in WEEKDAYS:
        # Missa própria de féria usada em vários dias da semana (ex.: Epi1-0a):
        # o nome guardado começa com um dia da semana — troca pelo de hoje.
        return weekday + name[len(first):]
    return name  # missa própria do dia (Cinzas, Quaresma, Têmporas, N. Sra. ao sábado…)


rule_ok, rule_bad = 0, []
for iso, (mm_id, _) in mm.items():
    cel = universal[iso]["celebration"]
    if cel.get("kind") not in ("feria", "octava"):
        continue
    actual = split_name(cel.get("name"))[0].replace(" (Transferido)", "")
    predicted = predicted_day_name(iso, mm_id, cel.get("kind"))
    if predicted == actual:
        rule_ok += 1
    else:
        rule_bad.append({"data": iso, "missa": mm_id, "ordo": actual, "regra": predicted})

# 2) camadas: festas cuja origem não é "ecclesia" (universal), como celebração ou comemoração.
def layer_feasts(days):
    feasts = {}
    for iso, d in sorted(days.items()):
        uni = universal[iso]["celebration"]
        entries = [(d["celebration"], True)] + [(c, False) for c in d.get("commemorations") or []]
        for item, principal in entries:
            if item.get("source") in (None, "ecclesia"):
                continue
            key = (item.get("source"), item.get("id"))
            nome, titulo = split_name(item.get("name"))
            f = feasts.setdefault(key, {
                "ordoId": item.get("id"), "origem": item.get("source"), "nome": nome, "titulo": titulo,
                "classe": item.get("rank"), "cor": COLOR.get(item.get("color"), item.get("color")),
                "tipo": item.get("kind"), "datas": Counter(), "substitui": Counter(), "comemoracaoEm": 0,
                "_isos": [],
            })
            f["datas"][iso[5:]] += 1
            f["_isos"].append(iso)
            if principal:
                f["substitui"][split_name(uni.get("name"))[0]] += 1
            else:
                f["comemoracaoEm"] += 1
    out = []
    for f in feasts.values():
        f["mmdd"] = f["datas"].most_common(1)[0][0]
        observed = f.pop("datas")
        f["datasObservadas"] = dict(observed)
        # Data-base da festa: a data fixa (MM-DD) ou a distância da Páscoa que
        # aparece na MAIORIA dos anos. Os outros anos são transferências
        # (ex.: Guadalupe em 13/12 quando o 12 cai num domingo do Advento; Sete
        # Dores no sábado quando a sexta da Paixão é São José) — quem decide
        # transferência é a regra de precedência (Fase 2), não esta tabela.
        isos = f.pop("_isos")
        total = len(isos)
        offsets = Counter((date.fromisoformat(i) - easter(int(i[:4]))).days for i in isos)
        top_mmdd, mmdd_hits = observed.most_common(1)[0]
        top_offset, offset_hits = offsets.most_common(1)[0]
        if mmdd_hits >= offset_hits:
            f["movel"], f["diasDaPascoa"], f["mmdd"] = False, None, top_mmdd
            f["transferenciasObservadas"] = sorted(i for i in isos if i[5:] != top_mmdd)
        else:
            f["movel"], f["diasDaPascoa"], f["mmdd"] = True, top_offset, None
            f["transferenciasObservadas"] = sorted(
                i for i in isos if (date.fromisoformat(i) - easter(int(i[:4]))).days != top_offset)
        f["confianca"] = f"{max(mmdd_hits, offset_hits)}/{total} anos"
        f["substitui"] = dict(f["substitui"])
        out.append(f)
    # Fixas por data; móveis (sem mmdd) no fim, pela distância da Páscoa.
    return sorted(out, key=lambda f: (f["mmdd"] is None, f["mmdd"] or "", f["diasDaPascoa"] or 0, f["nome"]))


camadas = {"brasil": layer_feasts(brasil), "fsspx": layer_feasts(fsspx)}

meta = {
    "geradoEm": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    "fonte": "https://ordo.fsspx.org/api/v1/export/json (lang=pt)",
    "anos": [YEAR_FROM, YEAR_TO],
}
regras = {
    "descricao": "Nome do DIA nas férias e oitavas (a missa é a do domingo/festa; o nome do dia vem desta regra)",
    "feriaDoTemporal": "{diaDaSemana} depois do {nome da missa do domingo}, quando a missa da féria é a do domingo (soEmFerias=false; ex.: Terça-feira depois do 1.º Domingo do Advento)",
    "missaPropriaDeFeria": "o próprio nome da missa (soEmFerias=true; ex.: Quarta-feira de Cinzas); se começar por um dia da semana, troca-se pelo dia de hoje",
    "feriaDoNatal": "{dia} de {mês}  (missas sancti:01-01 e sancti:01-06; ex.: 4 de janeiro)",
    "oitavaDoNatal": "{dia} de dezembro na Oitava do Natal",
    "validacao": {"acertos": rule_ok, "erros": len(rule_bad), "exemplosDeErro": rule_bad[:40]},
}
json.dump({"_meta": meta, "nomes": nomes, "regrasDoDia": regras, "conflitos": conflitos},
          open(f"{OUT_DIR}/nomes-pt.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"regra dos dias de féria: {rule_ok} acertos, {len(rule_bad)} erros")
json.dump({"_meta": meta, **camadas}, open(f"{OUT_DIR}/camadas.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

print(f"nomes: {len(nomes)} ids, {len(conflitos)} com mais de um nome no Ordo")
for k, v in camadas.items():
    print(f"camada {k}: {len(v)} festas próprias")
