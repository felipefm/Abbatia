# syntax=docker/dockerfile:1
#
# Calendário e próprios da Missa de 1962 em português, para a Abbatia.
#
# É o backend do Missalemeum (https://github.com/mmolenda/Missalemeum, MIT),
# que calcula o calendário de 1962 e monta os próprios a partir do Divinum
# Officium (MIT), com um patch NOSSO que acrescenta o português (ver
# abbatia/aplicar_patch.py). Versões FIXAS (commits abaixo): atualizar é uma
# decisão explícita — muda o ARG, reconstrói e roda de novo a varredura de
# testes (ver README.md).
#
# Contexto de build: a RAIZ do repositório (para incluir
# Scriptorium/data/calendario-1962/nomes-pt.json); o que entra no contexto é
# limitado por Calendario1962/Dockerfile.dockerignore.

# ============================================================================
# ESTÁGIO 1 — FONTES (Missalemeum + Divinum Officium nos commits fixos)
# ============================================================================
FROM alpine/git:2.47.2 AS fontes
ARG MISSALEMEUM_COMMIT=9fc707725229b1df546cd9b27f6db1b277235125
WORKDIR /src
RUN git init -q missalemeum \
    && cd missalemeum \
    && git remote add origin https://github.com/mmolenda/Missalemeum.git \
    && git fetch -q --depth 1 origin "$MISSALEMEUM_COMMIT" \
    && git checkout -q FETCH_HEAD \
    && git submodule update -q --init --depth 1 backend/resources/divinum-officium \
    && git -C backend/resources/divinum-officium rev-parse HEAD > /src/divinum-officium.commit

# ============================================================================
# ESTÁGIO 2 — APLICAÇÃO (mesma base e dependências do Dockerfile do Missalemeum)
# ============================================================================
FROM python:3.13-slim-bookworm

# Bibliotecas nativas que o Missalemeum usa (geração de PDF via weasyprint é
# importada na inicialização, mesmo sem usarmos PDF).
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       libcairo2 pango1.0-tools libpango-1.0-0 libpangocairo-1.0-0 libgdk-pixbuf2.0-0 \
       libffi8 libxml2 libxslt1.1 libjpeg62-turbo fonts-dejavu-core shared-mime-info \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

ENV SETUPTOOLS_SCM_PRETEND_VERSION=0.0.0+abbatia
WORKDIR /app

COPY --from=fontes /src/missalemeum/backend/pyproject.toml ./
COPY --from=fontes /src/missalemeum/backend/api ./api
COPY --from=fontes /src/missalemeum/backend/pdf ./pdf
RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir -e .

# Só o que o português precisa do Divinum Officium: latim (base e fallback) e
# português (missa + Comum das Horas, que algumas missas referenciam).
ARG DO=/src/missalemeum/backend/resources/divinum-officium/web/www
COPY --from=fontes ${DO}/missa/Latin ./resources/divinum-officium/web/www/missa/Latin
COPY --from=fontes ${DO}/missa/Portugues ./resources/divinum-officium/web/www/missa/Portugues
COPY --from=fontes ${DO}/horas/Latin/Commune ./resources/divinum-officium/web/www/horas/Latin/Commune
COPY --from=fontes ${DO}/horas/Portugues/Commune ./resources/divinum-officium/web/www/horas/Portugues/Commune
COPY --from=fontes /src/missalemeum/backend/resources/ordo ./resources/ordo
COPY --from=fontes /src/missalemeum/backend/resources/propers ./resources/propers
COPY --from=fontes /src/missalemeum/backend/resources/supplement ./resources/supplement
COPY --from=fontes /src/missalemeum/backend/resources/divinum-officium-local ./resources/divinum-officium-local
COPY --from=fontes /src/divinum-officium.commit ./resources/divinum-officium.commit

# Patch da Abbatia: idioma "pt" (constantes em português + nomes importados do Ordo).
COPY Calendario1962/abbatia ./abbatia
COPY Scriptorium/data/calendario-1962/nomes-pt.json ./abbatia/pt/nomes-pt.json
RUN python3 abbatia/aplicar_patch.py /app

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/pt/api/v5/version', timeout=4)"

# 1 worker basta para um usuário (o Missalemeum original usa 2).
CMD ["gunicorn", "--bind", "0.0.0.0:8080", "-w", "1", "-k", "uvicorn.workers.UvicornWorker", "api.app:app"]
