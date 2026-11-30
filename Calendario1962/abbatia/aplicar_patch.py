"""Patch da Abbatia sobre o backend do Missalemeum: acrescenta o português.

Uso (no build da imagem): python3 abbatia/aplicar_patch.py /app

O que faz:
  1. Registra o idioma "pt" (pasta "Portugues" do Divinum Officium) na lista
     de idiomas e na validação de idioma da API.
  2. Instala as constantes em português (abbatia/pt -> api/constants/pt),
     que carregam os nomes importados do Ordo (nomes-pt.json).
  3. Parser: o Missalemeum lê o arquivo principal de cada missa de uma cópia
     local curada que só existe para latim/inglês/polonês. Para "pt", quando
     não há cópia local, lê direto do Divinum Officium; e, se nem lá houver
     o arquivo em português, cai para o latim procurando TAMBÉM na cópia local
     (antes procurava só no Divinum Officium e dava erro 500 em missas como
     Tempora/Nat1-1).

Cada troca confere o texto original exato: se o Missalemeum mudar (novo
commit), o build FALHA aqui em vez de gerar uma imagem silenciosamente errada.
"""
import os
import shutil
import sys

APP = sys.argv[1] if len(sys.argv) > 1 else "/app"
HERE = os.path.dirname(os.path.abspath(__file__))


def patch(relative, old, new):
    path = os.path.join(APP, relative)
    text = open(path, encoding="utf-8").read()
    if text.count(old) != 1:
        sys.exit(f"[patch] trecho esperado não encontrado (ou repetido) em {relative}:\n{old}")
    open(path, "w", encoding="utf-8").write(text.replace(old, new, 1))
    print(f"[patch] {relative}")


patch("api/constants/common.py",
      "LANGUAGES = {'en': 'English', 'pl': 'Polski'}",
      "LANGUAGES = {'en': 'English', 'pl': 'Polski', 'pt': 'Portugues'}")

patch("api/apiv5.py", '    PL = "pl"\n', '    PL = "pl"\n    PT = "pt"\n')

patch("api/propers/parser.py",
      """        if is_local:
            full_path = os.path.join(cc.LOCAL_DIVOFF_DIR, 'web', 'www', 'missa', DIVOFF_LANG_MAP[lang], partial_path)
            if not os.path.exists(full_path):
                return None
            return full_path
""",
      """        if is_local:
            full_path = os.path.join(cc.LOCAL_DIVOFF_DIR, 'web', 'www', 'missa', DIVOFF_LANG_MAP[lang], partial_path)
            if os.path.exists(full_path):
                return full_path
            if lang != 'pt':
                return None
            # Abbatia: o português não tem cópia local curada no Missalemeum;
            # usa o arquivo do Divinum Officium diretamente.
""")

patch("api/propers/parser.py",
      """            except ProperNotFound:
                parsed_source = self._read_source(partial_path, LANGUAGE_LATIN, lookup_section)
""",
      """            except ProperNotFound:
                # Abbatia: sem o arquivo no vernáculo, cai para o latim procurando
                # também na cópia local curada (is_local), onde estão missas como
                # Tempora/Nat1-1 que não existem no Divinum Officium principal.
                parsed_source = self._read_source(partial_path, LANGUAGE_LATIN, lookup_section, is_local=is_local)
""")

target = os.path.join(APP, "api/constants/pt")
if os.path.exists(target):
    shutil.rmtree(target)
shutil.copytree(os.path.join(HERE, "pt"), target)
print("[patch] api/constants/pt instalado")

# O "ordinário" da Missa ainda não tem versão em português: usa o inglês do
# Missalemeum só para o endpoint /ordinary não quebrar com "pt".
ordo_pt = os.path.join(APP, "resources/ordo/pt")
if not os.path.exists(ordo_pt):
    shutil.copytree(os.path.join(APP, "resources/ordo/en"), ordo_pt)
print("[patch] ok")
