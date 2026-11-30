# Calendario1962 — calendário e Missa de 1962 em português

Serviço interno da Abbatia (container `abbatia-calendario-1962`) que calcula o
calendário do Missal de 1962 e monta os **próprios da Missa** de cada dia em
**português com o latim ao lado**. É consultado pelo Scriptorium; não fica
exposto para o navegador.

## O que é

- **[Missalemeum](https://github.com/mmolenda/Missalemeum)** (backend
  Python/FastAPI, licença MIT): motor do calendário de 1962 (precedência,
  comemorações, transferências) e montagem dos próprios a partir do
  **[Divinum Officium](https://github.com/DivinumOfficium/divinum-officium)**
  (licença MIT).
- **Patch da Abbatia** (`abbatia/`): acrescenta o português, que o
  Missalemeum não tem — ver o cabeçalho de `abbatia/aplicar_patch.py`. Os
  nomes das missas em português vêm de
  `Scriptorium/data/calendario-1962/nomes-pt.json` (importados do Ordo, ver
  `PROVENIENCIA.md` lá).

## Versões fixas

| Projeto | Commit |
|---|---|
| Missalemeum | `9fc707725229b1df546cd9b27f6db1b277235125` (ARG `MISSALEMEUM_COMMIT` no Dockerfile) |
| Divinum Officium | `f57c02a34f3d282e0df2de6577add3377894a9b1` (submódulo daquele commit do Missalemeum; gravado na imagem em `/app/resources/divinum-officium.commit`) |

Atualizar = trocar o ARG, reconstruir e repetir a validação abaixo. Se o
código do Missalemeum mudar nos pontos que o patch altera, o build falha de
propósito.

## Endpoints usados

- `GET /pt/api/v5/proper/{AAAA-MM-DD}` — missa do dia: `info` (id da missa,
  título, classe, cores, comemorações, missas impedidas) e `sections`
  (cada uma com `[[texto em português, texto em latim]]`).
- `GET /pt/api/v5/calendar/{ano}` — o ano inteiro (título, classe, cores).

## Validação (30/11/2026)

Varredura do ano litúrgico 2026/27 inteiro em `/pt/api/v5/proper`: **95,6%
dos dias (348 de 364) com a missa toda em português**; 16 dias com alguma
seção em latim (sobretudo os ritos próprios — bênção das velas, cinzas,
ramos, Tríduo — e orações de alguns santos sem tradução no Divinum
Officium); nenhum erro. Classe e cor batem com o Ordo em 362 de 364 dias
(ver `docs/melhorias/fase0/`).
