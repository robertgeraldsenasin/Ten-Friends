FROM python:3.13-slim
WORKDIR /app
COPY pyproject.toml README.md ./
COPY src ./src
COPY web ./web
RUN pip install --no-cache-dir . && python web/build.py && useradd -m sige && mkdir /data && chown sige /data
USER sige
ENV HOST=0.0.0.0 PORT=8000 SIGE_DB=/data/sige.db SIGE_WEB=/app/web/dist
VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=30s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')"
CMD ["sige", "serve"]
