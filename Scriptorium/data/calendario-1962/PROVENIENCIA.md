# Calendário de 1962 — dados importados (proveniência)

Dados **factuais** do calendário tradicional (Missal de 1962), importados
**uma única vez** do [Ordo FSSPX](https://ordo.fsspx.org/pt) e guardados aqui,
versionados. O Oratorium/Scriptorium **não consulta o Ordo em tempo de
execução**: se a API do Ordo sair do ar, estes arquivos continuam valendo.
Decisão registrada em
[`docs/melhorias/05-dois-missais-e-anel-liturgico.md`](../../../docs/melhorias/05-dois-missais-e-anel-liturgico.md)
(Fase 0, item 4).

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `nomes-pt.json` | `nomes`: identificador da missa no Divinum Officium/Missalemeum (ex.: `sancti:12-02`, `tempora:Adv1-0`) → nome em português (`nome`, `titulo`, `genitivo`), mais o nome em inglês do Missalemeum (`en`) para conferência. `soEmFerias: true` = missa própria de dia de semana (Cinzas, Quaresma, Têmporas, N. Sra. ao sábado). `regrasDoDia`: como montar o nome do DIA nas férias, com a validação contra o Ordo. `conflitos`: ids que o Ordo nomeou de mais de um jeito (para revisão). |
| `camadas.json` | Festas próprias das camadas `brasil` (`source=brasilia`) e `fsspx` (`congregation=fsspx`): data-base (`mmdd`, ou `diasDaPascoa` se for móvel), nome, título, classe, cor, tipo, o que substitui no universal, transferências observadas e confiança (em quantos anos a data-base se confirmou). |
| `ferramentas/importar_ordo.py` | O script que gerou os dois arquivos. |

## De onde veio

- **Ordo FSSPX**, export JSON por ano (`/api/v1/export/json?year=AAAA&lang=pt`),
  anos **2026 a 2030**, em três camadas: universal (`congregation=` vazio),
  Brasil (`congregation=&source=brasilia`) e FSSPX (`congregation=fsspx`).
  Gerado em 30/11/2026. Só as listas factuais derivadas foram guardadas; os
  exports brutos não.
- **Missalemeum** (MIT, commit `9fc7077`), rodando localmente, para saber qual
  missa é celebrada em cada dia (`/en/api/v5/proper/{data}`) — o nome em
  português do Ordo é casado com essa missa no mesmo dia.
- **Divinum Officium** (MIT, commit `f57c02a3`, submódulo do Missalemeum) —
  os identificadores `sancti:`/`tempora:`/`commune:` apontam para os arquivos
  `web/www/missa/<idioma>/{Sancti,Tempora,Commune}/<id>.txt`.

Termos: o Ordo não publica página de termos; a página da API diz que o
calendário está "livremente acessível em JSON" e o `robots.txt` declara
`search=yes, ai-train=no, use=reference`. Por isso só listas factuais curtas
(nomes, datas, classes, cores) são guardadas, para uso pessoal, com crédito.

## Qualidade (na geração)

- **Nomes**: 337 missas nomeadas. Regra do nome do dia de féria validada em
  **693 de 694** férias/oitavas de 2026–2030 (a única exceção: 08/05/2027,
  sábado depois da Ascensão com missa de N. Sra., que o Ordo nomeia pela
  féria).
- **Normalizações** aplicadas aos nomes das missas: "(Transferido)" removido
  (é do dia, não da missa) e "Terceiro Domingo" → "3.º Domingo" (o Ordo usa
  "3.º" nas férias e nos demais domingos).
- **Camadas**: Brasil 12 festas, FSSPX 3 festas. Transferências observadas
  ficam registradas, mas quem decide transferência no Oratorium é a regra de
  precedência (Fase 2), não esta tabela.

## Como gerar de novo

No homelab, com o Missalemeum de teste rodando (ver
`docs/melhorias/fase0/README.md`) e os exports do Ordo em `<dir>`:

```sh
python3 ferramentas/importar_ordo.py <dir_exports_ordo> http://localhost:8196 . 2026 2030
```
