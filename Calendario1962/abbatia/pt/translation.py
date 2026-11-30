"""Constantes em português para o Missalemeum (patch da Abbatia).

Parte do inglês e sobrescreve o que aparece para o leitor: nomes das missas
(importados do Ordo — ver Scriptorium/data/calendario-1962/PROVENIENCIA.md),
rótulos das seções do próprio, comemorações, meses e dias da semana.
"""
import json
import os

from api.constants import common as constants
from ..en.translation import *  # noqa: F401,F403 — base: o que não for sobrescrito fica em inglês
from ..en.translation import TITLES as _TITLES_EN
from ..en.translation import SECTION_LABELS as _SECTION_LABELS_EN
from ..en.translation import SECTION_LABELS_MULTI as _SECTION_LABELS_MULTI_EN

_HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(_HERE, "nomes-pt.json"), encoding="utf-8") as _f:
    _NOMES = json.load(_f)["nomes"]


_DIAS = ("Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado")


def _nome_pt(proper_id, en):
    """'sancti:12-02:3:r' -> nome do Ordo para 'sancti:12-02' (com o título, se houver).

    Férias do Temporal sem nome próprio na tabela ('tempora:Adv1-2' = terça da
    1.ª semana do Advento) seguem a regra validada contra o Ordo em 693 de 694
    férias: '{dia da semana} depois do {nome do domingo}'."""
    key = ":".join(proper_id.split(":")[:2])
    entry = _NOMES.get(key)
    if entry:
        return f"{entry['nome']}, {entry['titulo']}" if entry.get("titulo") else entry["nome"]
    if key.startswith("tempora:") and len(key) > 2 and key[-2] == "-" and key[-1] in "123456":
        weekday = _DIAS[int(key[-1]) - 1]
        for suffix in ("0", "0r", "0a"):
            sunday = _NOMES.get(key[:-1] + suffix)
            if sunday and not sunday.get("soEmFerias"):
                return f"{weekday} depois do {sunday['nome']}"
    return en


TITLES = {proper_id: _nome_pt(proper_id, en) for proper_id, en in _TITLES_EN.items()}

PDF_RANK_LABELS = {1: "1.ª classe", 2: "2.ª classe", 3: "3.ª classe", 4: "4.ª classe"}
MONTHS_NOMINATIVE = ("", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
                     "setembro", "outubro", "novembro", "dezembro")
MONTHS_GENITIVE = MONTHS_NOMINATIVE
PDF_DATE_WEEKDAYS = ("segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado",
                     "domingo")
PDF_DATE_FORMAT = "{weekday}, {day} de {month} de {year}"
CALENDAR_COMMEMORATION_LABEL = "Comemoração"

COMMEMORATIONS = {
    constants.COMMEMORATION: "Comemoração",
    constants.COMMEMORATED_ORATIO: "Coleta da comemoração",
    constants.COMMEMORATED_SECRETA: "Secreta da comemoração",
    constants.COMMEMORATED_POSTCOMMUNIO: "Pós-comunhão da comemoração",
}

_ROTULOS = {
    "Communicantes": "Communicantes",
    "CommunioP": "Comunhão",
    "Communio": "Comunhão",
    "Evangelium": "Evangelho",
    "GradualeP": "Gradual",
    "Graduale": "Gradual",
    "Introitus": "Intróito",
    "Lectio": "Epístola",
    "OffertoriumP": "Ofertório",
    "Offertorium": "Ofertório",
    "Oratio": "Coleta",
    "Commemoratio Oratio": "Coleta da comemoração",
    "Postcommunio": "Pós-comunhão",
    "Commemoratio Postcommunio": "Pós-comunhão da comemoração",
    "Secreta": "Secreta",
    "Commemoratio Secreta": "Secreta da comemoração",
    "Sequentia": "Sequência",
    "Super populum": "Oração sobre o povo",
    "Prefatio": "Prefácio",
    "Tractus": "Trato",
    "De Benedictione Candelarum": "Bênção das velas",
    "De Distributione Candelarum": "Distribuição das velas",
    "De Processione": "Procissão",
    "Benedictio Palmorum": "Bênção dos ramos",
    "De distributione ramorum": "Distribuição dos ramos",
    "De lectione Evangelica": "Leitura do Evangelho",
    "De processione cum ramis benedictis": "Procissão com os ramos bentos",
    "Hymnus ad Christum Regem": "Hino a Cristo Rei",
    "Maundi": "Lava-pés",
    "Post Missam": "Depois da Missa",
    "Denudatione altaris": "Desnudamento do altar",
    "Lectiones": "Primeira parte: Leituras",
    "Passio": "Paixão",
    "Oratio Fidelium": "Segunda parte: Orações solenes",
    "Crucis Adoratione": "Terceira parte: Adoração da Santa Cruz",
    "CommunioQ": "Quarta parte: Comunhão",
    "Benedictio ignis": "Bênção do fogo",
    "De benedictione cerei Paschalis": "Bênção do círio pascal",
    "De solemni processione": "Procissão solene",
    "De praeconio paschali": "Precônio pascal",
    "De lectionibus": "Leituras",
    "De prima parte Litaniarum": "Primeira parte das Ladainhas",
    "De benedictione aquae baptismalis": "Bênção da água batismal",
    "De renovatione promissionum baptismatis": "Renovação das promessas do batismo",
    "De altera parte Litaniarum": "Segunda parte das Ladainhas",
    "De Missa solemni Vigiliae paschalis": "Missa solene da Vigília pascal",
    "Pro Laudibus": "Laudes",
    "Conclusio": "Conclusão",
    "Benedictio cinerum": "Bênção das cinzas",
}
# Qualquer seção que o inglês conheça e nós não, fica com o rótulo inglês.
SECTION_LABELS = {key: _ROTULOS.get(key, value) for key, value in _SECTION_LABELS_EN.items()}
def _rotulo_multi(key, value):
    """'GradualeL1' -> 'Gradual', 'LectioL3' -> 'Leitura', 'OratioL2' -> 'Coleta' (Têmporas, Vigília pascal)."""
    for base, rotulo in (("Graduale", "Gradual"), ("Lectio", "Leitura"), ("Oratio", "Coleta")):
        if key.startswith(base):
            return rotulo
    return value


SECTION_LABELS_MULTI = {key: _rotulo_multi(key, value) for key, value in _SECTION_LABELS_MULTI_EN.items()}


# Fórmulas fixas que o Divinum Officium escreve como macros ($Gloria, $Per
# Dominum, $Oremus…): o inglês as troca por texto em inglês, que vazava no meio
# da Missa em português. Mesmas condições/regex do inglês (inclusive o
# 'eiusde,' do upstream), só o texto muda.
import re as _re
from api.constants.common import TRANSFORMATIONS_COMMON as _TRANSFORMATIONS_COMMON

PATERNOSTER = (
    "Pai nosso, que estais nos céus,\n"
    "santificado seja o vosso nome;\n"
    "venha a nós o vosso reino;\n"
    "seja feita a vossa vontade, assim na terra como no céu.\n"
    "O pão nosso de cada dia nos dai hoje.\n"
    "Perdoai-nos as nossas ofensas, assim como nós perdoamos a quem nos tem ofendido.\n"
    "E não nos deixeis cair em tentação.\n"
    "Mas livrai-nos do mal. Amém."
)

TRANSFORMATIONS = _TRANSFORMATIONS_COMMON + [
    (lambda x: 'Gloria' in x, _re.compile(r'^[&$]Gloria\.*'), 'Glória ao Pai…'),
    (lambda x: 'Oremus' in x, _re.compile(r'^\$Oremus\.*'), 'Oremos.'),
    (lambda x: 'eiusde,' in x, _re.compile(r'^\$Per D[oó]minum eiusdem\.*'), 'Por Nosso Senhor…'),
    (lambda x: 'Per' in x and 'minum' in x, _re.compile(r'^\$Per D[oó]minum\.*'), 'Por Nosso Senhor…'),
    (lambda x: 'Per' in x and 'de' in x, _re.compile(r'^\$Per eu[mn]dem\.*'), 'Pelo mesmo Cristo, Nosso Senhor…'),
    (lambda x: 'Qui tecum' in x, _re.compile(r'^\$Qui tecum eiusdem\.*'), 'Que convosco vive e reina com Deus Pai…'),
    (lambda x: 'Qui tecum' in x, _re.compile(r'^\$Qui tecum\.*'), 'Que convosco vive e reina com Deus Pai…'),
    (lambda x: 'Qui vivis' in x, _re.compile(r'^\$Qui vivis\.*'), 'Vós que viveis…'),
    (lambda x: 'Deo' in x and 'ratias' in x, _re.compile(r'^\$Deo [Gg]ratias\.*'), 'Graças a Deus.'),
    (lambda x: 'Dominus' in x and 'obiscum' in x, _re.compile(r'^[&$]Dominus *[Vv]obiscum\.*'), '℣. O Senhor seja convosco. \n\r℟. E com o vosso espírito.'),
    (lambda x: 'Pater noster' in x, _re.compile(r'^\$Pater noster.*'), PATERNOSTER),
]


# Títulos que o Ordo não cobre (missas votivas e as Missas 2 e 3 de Finados):
# só entram quando o nome ainda está em inglês — um nome já vindo do Ordo
# (ex.: São José em 19/3) não é trocado.
_TITULOS_EXTRA = {
    "I Mass of the B. V. M. – Rorate": "I Missa de Nossa Senhora — Rorate",
    "II Mass of the B. V. M. – Vultum Tuum": "II Missa de Nossa Senhora — Vultum tuum",
    "III Mass of the B. V. M. – Salve, Sancta Parens": "III Missa de Nossa Senhora — Salve, Sancta Parens",
    "IV Mass of the B. V. M. – Salve, Sancta Parens": "IV Missa de Nossa Senhora — Salve, Sancta Parens",
    "V Mass of the B. V. M. – Salve, Sancta Parens": "V Missa de Nossa Senhora — Salve, Sancta Parens",
    "Most Holy Trinity": "Santíssima Trindade",
    "Holy Angels": "Santos Anjos",
    "St. Joseph": "São José",
    "Our Lord Jesus Christ, Supreme and Eternal Priest": "Nosso Senhor Jesus Cristo, Sumo e Eterno Sacerdote",
    "Sacred Heart of Jesus": "Sagrado Coração de Jesus",
    "Immaculate Heart of Mary": "Imaculado Coração de Maria",
    "Tempore Mortalitatis": "Em tempo de mortandade",
    "Ad Vocationes": "Pelas vocações",
    "Commemoration of All Souls – Second Mass": "Comemoração de Todos os Fiéis Defuntos — Segunda Missa",
    "Commemoration of All Souls – Third Mass": "Comemoração de Todos os Fiéis Defuntos — Terceira Missa",
    "The Nativity of Our Lord – Morning Mass": "Natividade de Nosso Senhor Jesus Cristo — Missa da Aurora",
    "The Nativity of Our Lord – Day Mass": "Natividade de Nosso Senhor Jesus Cristo — Missa do Dia",
}
TITLES = {proper_id: (_TITULOS_EXTRA.get(name, name) if name == _TITLES_EN.get(proper_id) else name)
          for proper_id, name in TITLES.items()}

from ..en.translation import VOTIVE_MASSES as _VOTIVE_MASSES_EN

_QUANDO = {
    "Advent": "Advento",
    "From Nativity util Purification": "Do Natal à Purificação",
    "From Feb 3 until Holy Wednesday": "De 3 de fevereiro à Quarta-feira Santa",
    "Eastertide": "Tempo Pascal",
    "From Trinity Sunday until Advent": "Da Santíssima Trindade ao Advento",
    "Votive": "Votiva",
    "Monday": "Segunda-feira",
    "Tuesday": "Terça-feira",
    "Wednesday": "Quarta-feira",
    "Thursday": "Quinta-feira",
    "Friday": "Sexta-feira",
    "First Saturday": "Primeiro sábado",
    "For the deliverance from death in time of pestilence": "Pela libertação da morte em tempo de epidemia",
    "For vocations": "Pelas vocações",
}
# Na lista de votivas o título vem do inglês traduzido (não do Ordo: para as
# cinco Missas de Nossa Senhora o Ordo dá o mesmo nome, "de Nossa Senhora ao
# sábado", e a lista ficaria sem como distinguir uma da outra).
VOTIVE_MASSES = [
    {**votiva,
     "title": _TITULOS_EXTRA.get(votiva["title"], TITLES.get(votiva["id"], votiva["title"])),
     "tags": [_QUANDO.get(tag, tag) for tag in votiva["tags"]]}
    for votiva in _VOTIVE_MASSES_EN
]
