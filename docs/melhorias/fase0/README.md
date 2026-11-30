# Fase 0 — validação do motor de 1962 e das camadas de calendário

Arquivos da Fase 0 do plano [05-dois-missais-e-anel-liturgico.md](../05-dois-missais-e-anel-liturgico.md):

| Arquivo | O que é |
|---|---|
| `compare.py` | Compara classe e cor de cada dia: Missalemeum x Ordo (universal), e lista o que as camadas Brasil e FSSPX mudam |
| `resultado.md` | Saída do `compare.py` para o ano litúrgico 2026/27 |
| `cobertura.py` | Mede, dia a dia, se a missa do dia existe completa em português no Divinum Officium |
| `cobertura.md` | Saída do `cobertura.py` (só os dias parciais/ausentes) |

Como reproduzir (no homelab):

```sh
# Missalemeum de teste (clone em /DATA/AppData/spikes/missalemeum, com o submódulo do Divinum Officium)
docker run -d --name missalemeum-spike --cpus 1 -m 512m -p 8196:8080 spike/missalemeum-backend:fase0
# exports do Ordo em ordo/{universal,brasil,fsspx}-{2026,2027}.json:
#   https://ordo.fsspx.org/api/v1/export/json?year=2026&lang=pt&congregation=            (universal)
#   ...&congregation=&source=brasilia                                                    (Brasil)
#   ...&congregation=fsspx                                                               (FSSPX)
python3 compare.py ordo http://localhost:8196 resultado.md
python3 cobertura.py http://localhost:8196 /DATA/AppData/spikes/missalemeum/backend/resources/divinum-officium cobertura.md
```
