# Dois missais (novo + 1962) e anel do ano litúrgico

Status: **proposta em avaliação** — não implementada. Planejada em 29/11/2026.

## Motivação

Inspirado no [Ordo FSSPX](https://ordo.fsspx.org/pt), dois diferenciais
para o Oratorium:

1. **Anel gráfico do ano litúrgico** — os tempos em volta de um círculo,
   com um marcador de "hoje" e o dia/celebração no centro.
2. **Os dois missais lado a lado** — o atual (Paulo VI, o que o Oratorium
   já mostra) e o de 1962. Não é só "outra tradução": o calendário é outro.
   Ex.: no 1º Domingo do Advento de 2026 o Oratorium mostra Mc 13,33-37 e o
   missal de 1962 traz Lc 21,25-33; santos, classes e algumas festas também
   diferem.

Além disso, trazer aos poucos as demais seções do Ordo (calendário do mês,
santos, martirológio, missas votivas/defuntos, Ofício do dia, exportar iCal).

**Restrição principal: não depender da API do Ordo.** Se eles fecharem a
API amanhã, o Oratorium não pode ficar sem informação.

## O que foi descoberto (e muda o plano)

- **O texto em português do Ordo é o mesmo do Divinum Officium.** O
  Intróito, a Oração e o Evangelho do 1º Domingo do Advento batem
  palavra por palavra com `web/www/missa/Portugues/Tempora/Adv1-0.txt` do
  repositório [DivinumOfficium/divinum-officium](https://github.com/DivinumOfficium/divinum-officium)
  (licença MIT, ativo — commit em 28/11/2026). Ou seja: a fonte que o Ordo
  usa é aberta e clonável.
- **Cobertura em PT do Divinum Officium é parcial:** `missa/Portugues/Tempora`
  tem 207 arquivos contra 523 em latim; `missa/Portugues/Sancti`, 351 contra
  524. Existe também `horas/Portugues` (Breviário).
- **Formato dos arquivos do Divinum Officium:** texto com seções
  `[Introitus]`, `[Oratio]`, `[Lectio]`, `[Graduale]`, `[Evangelium]`…;
  referências bíblicas em linhas `!Sl 24:1-3`; macros como `&Gloria` e
  `$Qui vivis`; herança entre arquivos (`@Tempora/...`). Os arquivos em
  latim trazem também `[Rank]` e `[Rule]` (regras da missa).
- **Motor de calendário de 1962 pronto: [Missalemeum](https://github.com/mmolenda/Missalemeum)**
  (licença MIT). Backend Python/FastAPI que calcula o calendário de 1962
  (precedência, transferências, comemorações) e serve próprios e iCal;
  tem `docker-compose.yaml`. Vernáculos: só inglês e polonês — aqui ele
  seria usado **só como motor de calendário**; os textos em PT vêm do
  Divinum Officium.
- **API pública do Ordo** (`https://ordo.fsspx.org/api/v1`, documentada em
  `/pt/export/api`): JSON, `lang=pt`, `source=brasil`, sem chave. Por dia:
  celebração, classe, cor, tempo, comemorações, missas impedidas,
  observâncias (jejum, abstinência, preceito, 1ª sexta/sábado); em
  `/texts`, o próprio completo da missa (statio, introit, oratio,
  epistola, graduale, alleluia, evangelia, offertorium, secreta,
  praefatio, communio, postcommunio); `scores=1` dá partituras SVG;
  `/image` dá a iluminura do dia (webp/avif/jpg, com crédito);
  `/export/json?year=` exporta o ano inteiro.

## Decisão: três camadas de calendário para 1962 (30/11/2026)

O lado de 1962 mostra **três camadas, sempre distinguidas na interface**:

1. **Universal** — calendário romano geral de 1962 (rubricas de 1960).
2. **Próprio do Brasil** — festas próprias do país.
3. **FSSPX** — festas próprias da Fraternidade São Pio X (o que o Ordo
   aplica por padrão).

Cada celebração guarda a sua **camada de origem** (`universal`, `brasil`,
`fsspx`) e o front mostra essa origem (selo/etiqueta), para nunca misturar
"o que vale para toda a Igreja" com "o que é próprio de um lugar ou de uma
congregação". Quando uma festa própria prevalece sobre a do universal, a do
universal continua visível como "impedida", como o Ordo faz.

Fontes de cada camada:

| Camada | Fonte | Observação |
|---|---|---|
| Universal | Divinum Officium (`Tabulae/Kalendaria/1960.txt`) e/ou motor do Missalemeum | Aberto, clonado e pinado |
| Brasil | Ordo, `source=brasilia` (`/api/v1/sources`) | Divinum Officium **não** tem; importar uma vez para o banco |
| FSSPX | Ordo, `congregation=fsspx` | Divinum Officium **não** tem; importar uma vez para o banco |

As camadas Brasil e FSSPX são listas curtas (data, nome, classe) e mudam
raramente: importação única, guardada localmente, revisada manualmente se
um dia o Ordo sair do ar. Isso entra na Fase 0 (validar) e na Fase 2
(modelo: campo de camada em `TraditionalDay`/comemorações).

## Princípios

1. **Nada externo em tempo real.** Toda fonte passa pelo Worker e é
   persistida no SQLite — o mesmo padrão já usado com Canção Nova/GCatholic.
2. **Fontes abertas clonadas e pinadas.** Divinum Officium e Missalemeum
   num commit fixo no homelab; atualizar é decisão explícita.
3. **Ordo só como oráculo e enriquecimento.** Usado uma vez para validar o
   motor de calendário e, opcionalmente, como fonte de iluminuras e
   partituras em cache. Se cair, o app só para de ganhar conteúdo novo.
4. **Mesmo padrão de código.** Novas interfaces em
   `Scriptorium.Application/Interfaces/IScrapers.cs`, implementações em
   `Scriptorium.Infrastructure` (como o `GCatholicCalendarScraper`).

## Fases

### Fase 0 — Spike de validação (1–2 dias, sem mexer no Oratorium)

- Subir o backend do Missalemeum num container de teste e gerar o ano
  litúrgico 2026/27.
- Comparar dia a dia com `ordo.fsspx.org/api/v1/export/json?year=2026`
  (celebração, classe, cor) e listar as divergências.
- Medir a cobertura PT do Divinum Officium nos dias reais do ano: quantos
  ficam 100% em PT e quantos caem para latim.
- Baixar as listas de festas próprias `brasilia` e `fsspx` do Ordo e
  conferir que a precedência sobre o universal bate com o Ordo.
- Ler os termos de uso do Ordo antes da Fase 6 (e antes da importação
  das listas próprias).
- **Saída:** decisão entre usar o Missalemeum como motor ou portar a lógica
  para C#.

#### Resultado da Fase 0 (30/11/2026)

Feita num container de teste no homelab (Missalemeum `9fc7077`, Divinum
Officium `f57c02a3`), contra o export JSON do Ordo. Scripts e relatórios
completos em [`fase0/`](fase0/) (`compare.py` → `resultado.md`,
`cobertura.py` → `cobertura.md`).

1. **Motor de calendário: Missalemeum serve.** No ano litúrgico 2026/27
   (364 dias), classe e cor da celebração principal batem com o Ordo
   (universal) em **362 dias (99,5%)**. As 2 diferenças são escolhas
   legítimas das rubricas, não erros: Domingo de Ramos (procissão
   vermelha, missa roxa — o Missalemeum lista as duas cores) e a
   Segunda-feira das Rogações (03/05/2027: missa das Rogações, roxa, ou
   féria, branca). **Decisão: usar o backend do Missalemeum como
   container próprio** (MIT, commit pinado), consultado só pelo Worker.
   Custo medido: imagem de 525 MB, ~160 MB de RAM com 2 workers (usar 1),
   15 ms para um ano inteiro.
2. **Camadas próprias são pequenas.** Em relação ao universal, a camada
   Brasil (`source=brasilia`) muda a celebração em **11 dias** do ano
   (ex.: Aparecida 12/10 1.ª classe, Guadalupe 12/12, Invenção da Santa
   Cruz 03/05, Santa Rosa de Lima 1.ª classe) e a FSSPX
   (`congregation=fsspx`) em **3 dias** (S. Pio X 1.ª classe e as duas
   festas de N. Sra. das Sete Dores). **Decisão: importar essas listas
   uma vez** para o banco (data, nome, classe, cor, origem) e aplicar a
   precedência no Scriptorium; os 14 casos acima viram os testes da regra
   de precedência na Fase 2.
3. **Textos em português (Divinum Officium):** nos dias reais do ano,
   **78% completos** (284), 17% parciais (62) e 5% sem arquivo PT (18 —
   ex.: oitava do Natal, missas de N. Sra. aos sábados). Estimativa
   conservadora: o verificador não segue as regras "vide Commune" dos
   arquivos latinos, então parte dos "parciais" provavelmente está
   completa via Comum. **Decisão: fallback para latim, marcado, com
   tradução opcional pelo LM Studio** (mesmo padrão das homilias).
4. **Nomes das celebrações em português: decisão em aberto.** O
   Missalemeum só tem inglês e polonês, e o cabeçalho `[Officium]` dos
   arquivos PT do Divinum Officium vem em latim. Opções: (a) importar uma
   vez a lista de nomes PT do Ordo (dado factual curto, ~400 nomes,
   guardado localmente); (b) traduzir do inglês/latim com o LM Studio e
   revisar. Recomendação: (a), com (b) como reserva. **Decidido (30/11/2026): (a)
   — importar do Ordo uma vez** (ver `Scriptorium/data/calendario-1962/`).
5. **Termos de uso do Ordo:** não há página de termos. A página da API
   diz que o calendário está "livremente acessível em JSON"; o
   `robots.txt` declara `search=yes, ai-train=no, use=reference`.
   Importar uma vez listas factuais (camadas próprias e nomes) para uso
   pessoal cabe nisso; copiar em massa textos/imagens não — e não é
   preciso (textos vêm do Divinum Officium). Imagens (Fase 6) só com
   crédito e com moderação.

### Fase 1 — Anel litúrgico (só frontend, zero dependência)

- Componente `Oratorium/src/components/LiturgicalRing.tsx` em SVG,
  reaproveitando/estendendo `src/lib/liturgicalSeasons.ts` (que já calcula
  a Páscoa por Meeus/Jones/Butcher e as fronteiras dos tempos).
- Duas segmentações:
  - **Missal novo:** Advento, Natal, Tempo Comum, Quaresma, Tríduo, Páscoa.
  - **1962:** Advento, Natal, Epifania, Septuagésima, Quaresma, Tempo
    Pascal, depois de Pentecostes.
- Marcador de "hoje", setas para dia anterior/seguinte, clique num tempo
  para pular até ele.
- Entra no topo de `DevotionalPage.tsx`, junto/no lugar do
  `LiturgicalHeader`.
- **Feito em 30/11/2026** (branch `feature/anel-liturgico`):
  `src/lib/liturgicalYear.ts` + `src/components/LiturgicalRing.tsx`. O anel
  virou o cabeçalho do dia e substituiu o `LiturgicalHeader` (removido).
  Rótulos em duas faixas (fora/dentro do anel) para os tempos curtos;
  escolha do missal salva no navegador. No modo 1962 o centro mostra só o
  tempo de 1962 — título/cor do dia continuam sendo do missal atual até a
  Fase 4. Natal do missal atual termina no Batismo do Senhor pela regra do
  Brasil.
- Testes vitest das fronteiras (Páscoa em março vs. abril; 1º Domingo do
  Advento em 27/nov vs. 3/dez).

### Fase 2 — Modelo de dados dual-rito (Scriptorium)

- Entidades novas em `Scriptorium.Domain/Entities`:
  - `TraditionalDay`: data, celebração, classe, cor, tempo, comemorações,
    jejum/abstinência/preceito.
  - `TraditionalProperSection`: dia, seção (Intróito, Oração, Epístola…),
    referência, texto, idioma, e flag "latim aguardando tradução" (espelho
    do `isAwaitingTranslation` das homilias).
- Migration EF no mesmo `scriptorium.db`.
- Interfaces: `ITraditionalCalendarSource` (adaptador do Missalemeum local)
  e `ITraditionalProperSource` (adaptador do repositório do Divinum
  Officium).
- `DailyDevotionalWorker` passa a preencher também o rito 1962 nos mesmos
  `DaysAhead`.
- Endpoints: `GET /api/devotional/{date}?rito=1962` e calendário do mês com
  os dois ritos.

### Fase 3 — Importador do Divinum Officium (a parte mais trabalhosa)

- Parser do formato `.txt`: seções, referências `!`, macros `&`/`$`,
  herança `@`.
- Ordem de fallback: **PT → latim**, opcionalmente tradução via LM Studio
  (`http://192.168.0.14:1234`, `google/gemma-4-e4b`), marcada como tal.
- Repositório num volume Docker, commit pinado no compose.

#### Resultado das Fases 2 e 3 (30/11/2026) — arquitetura mudou para melhor

Ao prototipar, descobriu-se que o Missalemeum já **monta os próprios a partir
do Divinum Officium** (herança entre arquivos, macros, regras, comemorações)
— só não tinha português. Com um **patch pequeno** (registrar o idioma `pt`,
ler o arquivo PT direto do Divinum Officium e corrigir o fallback para o
latim), ele passou a devolver a Missa do dia em português com o latim ao
lado. Isso **eliminou o parser de Divinum Officium em C#** (o maior risco
das Fases 2/3) e a necessidade de copiar os textos para o banco: o motor é
local, rápido (15–190 ms) e o resultado fica 12 h em memória.

O que foi feito:

- **`Calendario1962/`** (raiz do repo): build reprodutível do serviço
  `calendario-1962` — Missalemeum `9fc7077` + Divinum Officium `f57c02a3`
  fixos, patch `abbatia/aplicar_patch.py` (falha o build se o upstream
  mudar), constantes em português (`abbatia/pt/translation.py`, que carrega
  os nomes importados do Ordo e aplica a regra das férias). Só rede interna
  do Compose; ~95 MB de RAM.
- **Scriptorium**: `GET /api/tradicional/{data}` — celebração que vale,
  universal, festas próprias por camada (Brasil/FSSPX, sempre identificadas),
  comemorações, impedidas, estação e as seções da Missa em PT + latim
  (`latinOnly` quando falta tradução). Camadas embutidas de
  `data/calendario-1962/camadas.json`; precedência em
  `Application/Calendar1962/LayerPrecedence.cs` (1960 simplificada, com
  transferência de festas de 1.ª classe).
- **Testes** (`Scriptorium/tests`, primeiro projeto de testes do
  Scriptorium): 14 testes, entre eles a precedência **contra o Ordo em todos
  os 1826 dias de 2026–2030**, nas duas camadas — 0 divergências. Ponta a
  ponta (API real → calendario-1962): 417 dias, 834 comparações, 0
  divergências.

Cobertura em português (varredura do ano 2026/27 pela API real): **95,6%
dos dias com a Missa toda em PT**; 16 dias com alguma seção em latim (ritos
próprios — velas, cinzas, ramos, Tríduo — e orações de alguns santos).

Limitações conhecidas: festas próprias (Brasil/FSSPX) não têm textos no
motor — quando uma delas prevalece, a resposta traz `textsNote` e os textos
da Missa do universal; o "ordinário" da Missa ainda não tem português.

### Fase 4 — Frontend dual

- Seletor "Missal novo / Missal de 1962", persistido em localStorage e em
  query param (`?rito=1962`).
- Modo 1962: cabeçalho, classe, próprio completo da missa,
  jejum/abstinência.
- Card "Os dois missais hoje" comparando Evangelho e celebração.
- `MonthCalendar` mostrando os dois títulos.

#### Resultado da Fase 4 (30/11/2026)

- **Seletor de missal da página inteira** (`hooks/useMissal.ts`): o mesmo
  botão do anel, agora lembrado no localStorage e aceito na URL
  (`?rito=1962` / `?rito=novo`; o da URL vence e passa a ser o lembrado).
  Anel, próximos dias, calendário e conteúdo ficam em sincronia.
- **Modo 1962**: centro do anel com a celebração de 1962; selos com cor,
  classe e a camada própria (Brasil/FSSPX) quando é dela; **Missa do dia**
  (`TraditionalMass`) com cada parte em português e o latim ao lado (botão
  "Esconder o latim", lembrado), aviso nas partes só em latim, quadro com o
  universal quando prevalece uma festa própria, festas impedidas/transferidas,
  comemorações, estação e o aviso `textsNote`. Sumário lateral lista as
  partes da Missa. Cor da barra lateral com os significados de 1962.
- **"Os dois missais hoje"** (barra lateral, nos dois modos): celebração e
  referência do Evangelho em cada missal, com botão para trocar.
- **"Os próximos dias" e calendário do mês** no missal escolhido; a dica de
  cada dia do calendário traz a celebração nos dois missais.
- **API**: `GET /api/tradicional/calendario/{ano}/{mes}` (só a celebração de
  cada dia, até 4 consultas ao motor em paralelo, com cache).
- **Correção**: fórmulas fixas da Missa (`$Gloria`, `$Per Dominum`,
  `$Oremus`, Pai-Nosso…) vinham em **inglês** no meio do português ("Glory Be
  to the Father…"); o patch agora as traz em português.
- Varredura de 47 dias (dez/2026–abr/2027) atrás de inglês no português: só
  sobrou o Gradual de 15/02/2027, que está em inglês no próprio arquivo
  `Portugues/Tempora/Quad1-1.txt` do Divinum Officium (problema do upstream).
- Ainda fora: jejum/abstinência (o motor não informa), ordinário da Missa em
  português e textos próprios das festas do Brasil/FSSPX.

### Fase 5 — Demais seções do Ordo (ordem de valor/esforço)

1. Próximos dias e calendário do mês — já sai do banco.
2. Santos: índice, por data, Nossa Senhora (mesclando com a Canção Nova).
3. Missas votivas e de defuntos — `Commune` do Divinum Officium.
4. Martirológio.
5. Exportar iCal — gerado a partir dos próprios dados.
6. Ofício do dia (Breviário) — o maior; `horas/Portugues` existe, mas é
   outro parser e muita UI.
7. Orações e bênçãos — baixa prioridade.

#### Andamento da Fase 5 (30/11/2026)

- **1. "O mês"** (`/mes/AAAA-MM`, link "O mês" no topo e no nome do mês do
  calendário lateral): todos os dias com a celebração nos dois missais lado a
  lado — cor, grau/classe e camada própria; o missal escolhido vem primeiro e
  dá a cor da barra; dias sem dado real no missal atual aparecem como
  "prévia". Seletor de missal extraído para `MissalToggle` (o anel usa o mesmo).
- **5. Exportar / assinar (iCal)**: `GET /api/calendario/atual.ics` e
  `GET /api/calendario/1962.ics` — um evento de dia inteiro por dia, do mês
  passado até 12 meses à frente (RFC 5545 escrito à mão, `Calendar/IcsWriter.cs`).
  Montar o de 1962 do zero leva ~50 s (≈420 consultas ao motor), por isso o
  feed fica 12 h em memória e `CalendarFeedWarmup` o prepara 1 min depois de
  a API subir e a cada 6 h. Na página do mês: "Assinar" (webcal://) e "Baixar .ics".
- **2. Santos** (`/santos`): o santoral de 1962 em português (≈330 festas
  do universal, nomes do Ordo, + festas fixas do Brasil/FSSPX) em três
  vistas — por data, índice A–Z com busca sem acentos, Nossa Senhora. Cada
  festa abre o dia dela no missal de 1962. API: `GET /api/tradicional/santoral`
  (`SantoralCatalog`, `nomes-pt.json` embutido).
- **3. Missas votivas e de defuntos** (`/missal/votivas`): as 13 votivas do
  motor (títulos e "quando se usa" traduzidos no patch) e a Missa de Requiem
  (as três Missas de Finados). API: `GET /api/tradicional/votivas[/{id}]`.
  De quebra, os dias com várias Missas (Finados, Natal) passaram a trazer
  todas (`otherMasses`), com seletor na Missa do dia.
- **4. Martirológio**: novo serviço interno **`divinum-officium`** (o motor
  do Divinum Officium no mesmo commit fixo, `DivinumOfficium/`), que já aplica
  as regras do Martirológio (índice, festas móveis, bissexto, lua). API:
  `GET /api/tradicional/martirologio/{data}` (Prima da véspera em PT). No
  Oratorium, card "Martirológio Romano" no dia, modo 1962.
- **6. Ofício do dia** (`/oficio/AAAA-MM-DD/hora`, link "Ofício" no topo e
  atalhos no dia, modo 1962): as oito Horas (Matinas a Completas) do
  Breviário de 1962 em português, montadas pelo `divinum-officium` com o
  **latim como idioma reserva** (o padrão do motor era o inglês — ex.: as
  Leituras das Matinas). API: `GET /api/tradicional/oficio/{data}/{hora}`
  (`DivinumOfficiumOffice`): cada parte com título e linhas classificadas
  (versículo, resposta, antífona, título, verso numerado, rubrica, texto).
  Varredura de 32 Horas (4 dias, inclusive Natal e Imaculada): 4.757 linhas,
  0 restos de HTML/inglês.

**Fase 5 concluída** (Fase 6, iluminuras/partituras do Ordo, é opcional).

### Fase 6 — Ordo como enriquecimento em cache (opcional)

- Iluminuras baixadas para volume local, com legenda e crédito.
- Partituras, idem.
- Tudo atrás de flag de configuração; falha nunca bloqueia o devocional.

## Recursos da página inicial do Ordo (pedido em 30/11/2026)

Elementos da página inicial do Ordo que o Oratorium ainda não tem, e em que
fase cada um entra:

| Recurso do Ordo | O que é | Fase | Observação |
|---|---|---|---|
| Selos do dia (cor, classe, tipo) | "Vermelho · 2.ª classe · Festa" sob o anel | 1c (cor/tipo, missal atual) e 4 (classe, 1962) | O missal atual não tem "classe"; tem grau (Solenidade/Festa/Memória), que já vem no título da API ("… - Festa \| …") e pode ser extraído. Classe é do 1962 |
| Atalhos do dia | Textos da Missa · Ofício do dia · Vida do santo · Martirológio | 4 e 5 | "Vida do santo" já existe (card do santo); os outros dependem do Divinum Officium |
| **Os próximos dias** | Faixa com os 7 dias seguintes: número, dia da semana, celebração, classe, barra na cor | **1b (já dá para fazer)** | O endpoint `/api/devotional/calendar/{ano}/{mês}` já devolve título e cor de cada dia; classe entra na Fase 4 |
| Hub de seções | Cards Calendário / Missal / Breviário / Santos com subpáginas | 5 | Cada item vira uma rota nova no Oratorium |
| Calendário › O mês, O ano em gráfico, Tempos litúrgicos | Páginas de calendário | 1b/5 | "O ano em gráfico" é o anel (feito); "O mês" amplia o `MonthCalendar` |
| Calendário › Todos os próprios, Código de rubricas | Próprios (Brasil/FSSPX) e rubricas de 1960 | 5 | Depende da importação das camadas (Fase 0/2) |
| Missal › Missa do dia, votivas, defuntos, orações, bênçãos | Textos | 3/5 | Divinum Officium |
| Breviário › Ofício do dia, Ofício parvo, defuntos, apêndice | Horas | 5 | Maior esforço (outro parser e muita tela) |
| Santos › Índice, Nossa Senhora, por data, por lugar, por século, Martirológio | Santoral | 5 | Mescla Canção Nova + calendário 1962 + Divinum Officium |
| Ferramentas › Exportar, Assinar (iCal) | Exportação | 5 | Gerado dos próprios dados |
| Ferramentas › Integrar num site, API | Embutir/API | — | O Scriptorium já é uma API; documentar se for útil |
| Ferramentas › Locais de Missa, Scriptura | Links externos do Ordo | — | Fora do escopo (são serviços da FSSPX) |

Próximo passo sugerido: **Fase 1b — "Os próximos dias"** (faixa abaixo do
anel, dados que já existem, sem depender do 1962) e **1c — selos do dia**
(cor + grau do missal atual).

## Mapa das seções do Ordo

| Seção do Ordo | Como trazer | Observação |
|---|---|---|
| Calendário: mês, anel, tempos | Cálculo local | Oratorium já tem parte (`liturgicalSeasons.ts`) |
| Missa do dia, votivas, defuntos | Divinum Officium | Fases 3 e 5 |
| Breviário (Ofício, Ofício parvo, defuntos) | Divinum Officium | É o carro-chefe do DO, mas volumoso |
| Santos (por data, índice, Nossa Senhora) | Cálculo local + DO + Canção Nova | |
| Martirológio | DO / Ordo em cache | |
| Orações, bênçãos | DO | Textos fixos |
| Exportar / assinar (iCal) | Gerado dos próprios dados | |
| Iluminuras, partituras | Ordo em cache | Fase 6, opcional |

## Riscos

- **Parser do Divinum Officium:** herança entre arquivos e macros — maior
  custo e maior chance de bug.
- **Lacunas em PT:** ~40% do Temporal e ~67% do Santoral existem em PT;
  alguns dias aparecerão em latim até serem traduzidos.
- **Correção do calendário:** transferências e comemorações são delicadas;
  a Fase 0 existe para medir isso contra o Ordo.
- **Direitos da tradução:** a licença MIT cobre o código do Divinum
  Officium; a procedência da tradução portuguesa não está clara. Ok para
  uso pessoal no homelab; atenção se o app virar público.
- **Recursos do homelab:** mais um container (backend do Missalemeum), leve.

## Ordem sugerida

Fase 0 → **Fase 1** (vitória visual rápida, sem risco) → Fases 2+3 juntas →
Fase 4 → Fases 5 e 6 incrementalmente.

## Relacionado

- [01-pre-raspagem-ciclos-liturgicos.md](01-pre-raspagem-ciclos-liturgicos.md):
  o mesmo raciocínio de "conteúdo cíclico não precisa ser raspado todo dia"
  vale ainda mais para o missal de 1962, que é totalmente fixo.
- Card "O Papa sobre este Evangelho" (discutido na mesma sessão): usar a
  API de busca do Vatican-Scraper (`http://192.168.0.11:8112/api/search`)
  num card lateral do devocional. A consulta funciona melhor a partir do
  tema do dia (ex.: "vigilância no Advento") do que do texto bruto do
  Evangelho; depende do LM Studio para o embedding da pergunta, então o
  card deve sumir em silêncio se a busca falhar (ou o Worker pré-calcula
  os relacionados de cada dia).
