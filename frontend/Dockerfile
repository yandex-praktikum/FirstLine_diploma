FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --ignore-scripts || npm install --ignore-scripts
COPY . .
RUN npm run build

FROM nginx:1.25-alpine
LABEL org.opencontainers.image.title="Первая линия"
LABEL org.opencontainers.image.description="Sealed React SPA for Pervaya Liniya Helpdesk"
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
