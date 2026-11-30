# syntax=docker/dockerfile:1
#
# Divinum Officium (https://github.com/DivinumOfficium/divinum-officium, MIT)
# rodando no homelab, só na rede interna do Compose, para a Abbatia:
# Martirológio e Ofício do dia (Breviário) do Missal/Breviário de 1962 em
# português. É o mesmo projeto de onde o Missalemeum (Calendario1962/) tira os
# textos da Missa, no MESMO commit fixo — atualizar é uma decisão explícita
# (muda o ARG e os dois serviços juntos). Ver README.md.
#
# Baseado no Dockerfile do próprio Divinum Officium, com quatro diferenças
# (a quarta: compila os módulos Perl num estágio separado, para a imagem final
# não levar o compilador):
# clona o commit fixo (em vez de copiar um checkout), não roda o cron/aquecimento
# do "ordo" (não usamos) e não faz chmod/chown da árvore inteira (~35 mil
# arquivos: só duplicava 300 MB numa camada nova e levava muitos minutos — os
# arquivos já vêm legíveis do git).

FROM alpine/git:2.47.2 AS fontes
ARG DIVINUM_OFFICIUM_COMMIT=f57c02a34f3d282e0df2de6577add3377894a9b1
WORKDIR /src
RUN git init -q divinum-officium \
    && cd divinum-officium \
    && git remote add origin https://github.com/DivinumOfficium/divinum-officium.git \
    && git fetch -q --depth 1 origin "$DIVINUM_OFFICIUM_COMMIT" \
    && git checkout -q FETCH_HEAD \
    && printf '{"commit": "%s"}\n' "$DIVINUM_OFFICIUM_COMMIT" > web/buildinfo

# Estágio de compilação: os módulos Perl com partes em C (Starman etc.) precisam
# do compilador; só o resultado (/usr/local/lib/perl5 e os executáveis) vai para
# a imagem final, que fica sem build-essential (~600 MB a menos).
FROM perl:5.40-slim AS modulos
RUN apt-get update && apt-get install -y --no-install-recommends build-essential libssl-dev zlib1g-dev     && rm -rf /var/lib/apt/lists/*
COPY --from=fontes /src/divinum-officium/cpanfile /tmp/cpanfile
RUN cpanm --notest App::cpm && cpm install -g --cpanfile /tmp/cpanfile

FROM perl:5.40-slim
# Os scripts CGI rodam com o Perl do Debian (/usr/bin/perl, pela 1.ª linha de
# cada .pl), que não enxerga os módulos de /usr/local: por isso os módulos que
# eles usam vêm também como pacotes do Debian — a mesma lista do Dockerfile
# original do Divinum Officium, menos o compilador.
RUN apt-get update && apt-get install -y --no-install-recommends dumb-init curl perl-modules libcgi-pm-perl libcgi-session-perl libhttp-message-perl liburi-perl libwww-perl libplack-perl     && rm -rf /var/lib/apt/lists/*
COPY --from=modulos /usr/local/lib/perl5 /usr/local/lib/perl5
COPY --from=modulos /usr/local/bin /usr/local/bin

WORKDIR /var/www
COPY --from=fontes /src/divinum-officium/web /var/www/web
COPY --from=fontes /src/divinum-officium/lexicon-tools /var/www/lexicon-tools
COPY --from=fontes /src/divinum-officium/app.psgi /var/www/app.psgi

# Léxico pré-compilado (o app.psgi carrega na inicialização) e a pasta de cache
# do "ordo", que o app.psgi espera existir.
RUN perl /var/www/lexicon-tools/build_lexicon_storable.pl \
    && mkdir -p /var/www/web/ordo-cache && chown www-data:www-data /var/www/web/ordo-cache

EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=15s --start-period=30s --retries=3 \
  CMD curl -fsS -o /dev/null "http://127.0.0.1:8080/cgi-bin/horas/officium.pl?command=prayCompletorium&lang2=Portugues" || exit 1
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
# 2 workers bastam para a Abbatia (o original usa 20, para o site público).
CMD ["starman", "--port", "8080", "--host", "0.0.0.0", "--workers", "2", "--preload-app", "--user", "www-data", "--group", "www-data", "/var/www/app.psgi"]
