FROM python:3.14-slim AS backend
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir --disable-pip-version-check -r requirements.txt \
    && mkdir -p /app/data/local && chown 10001:10001 /app/data/local
COPY server/ server/
COPY engine/ engine/
COPY tests/ tests/
COPY data/menu.json data/menu.json
COPY data/photos/ data/photos/
COPY docker/start.py .
USER 10001:10001
EXPOSE 8000
CMD ["python", "start.py"]

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY tsconfig.json vite.config.ts ./
COPY web/ web/
RUN npm run build

FROM nginx:alpine AS frontend
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80
