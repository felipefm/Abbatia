# Testes do Scriptorium

Projeto xUnit em `Scriptorium.Tests/`, fora do `Scriptorium.sln` de propósito
(o Dockerfile de produção restaura a solução inteira e não precisa dos pacotes
de teste).

Rodar no homelab (não precisa de .NET instalado — usa a imagem do SDK):

```sh
cd /DATA/AppData/Abbatia/Scriptorium
docker run --rm -v "$PWD":/src -v scriptorium-nuget:/root/.nuget/packages -w /src \
  mcr.microsoft.com/dotnet/sdk:8.0 dotnet test tests/Scriptorium.Tests
```

## O que cobrem

| Teste | O quê |
|---|---|
| `LayerPrecedenceTests` | Precedência das camadas Brasil/FSSPX do calendário de 1962 **contra o Ordo, dia a dia, 2026–2030** (fixture `precedencia-ordo-2026-2030.json`), transferências (Guadalupe, Sete Dores) e a regra básica |
| `MissalemeumMassSourceTests` | Leitura da resposta real do serviço Calendario1962 (fixtures capturadas), nomes de dias de féria e a resposta do endpoint `/api/tradicional/{data}` |
