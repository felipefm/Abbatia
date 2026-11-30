# divinum-officium — Martirológio e Ofício do dia (1962) para a Abbatia

Serviço interno do Compose (sem porta publicada no host) que roda o
[Divinum Officium](https://github.com/DivinumOfficium/divinum-officium) (MIT)
num **commit fixo** — o mesmo de onde o `calendario-1962` tira os textos da
Missa. O Scriptorium consulta `http://divinum-officium:8080/cgi-bin/horas/officium.pl`
com `lang1=lang2=Portugues` e `version=Rubrics 1960 - 1960` e extrai o texto.

- **Martirológio**: lido na Prima da véspera (`command=prayPrima`, data do
  dia anterior). Usado por `GET /api/tradicional/martirologio/{data}`.
- O motor já aplica as regras do Martirológio (índice, festas móveis, ano
  bissexto, idade da lua) e cai para o latim onde falta tradução.

Atualizar o Divinum Officium = trocar `DIVINUM_OFFICIUM_COMMIT` aqui **e** o
commit do Missalemeum em `Calendario1962/Dockerfile` (que traz o mesmo
Divinum Officium como submódulo), reconstruir e rodar os testes.

Consumo: ~50 MB de RAM com 2 workers; ~1 s por consulta.

Direitos: o código é MIT; a procedência das traduções portuguesas do
Divinum Officium não é declarada — ok para uso pessoal no homelab (mesma
ressalva de `docs/melhorias/05`).
