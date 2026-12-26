# API do Task Eagle Eye. Build em duas etapas: a imagem final só tem o JS compilado
# e as dependências de produção, e roda como usuário sem privilégios.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
# Fotos de perfil: pasta própria, writable pelo usuário sem privilégios (ver docker-compose.yml
# para o volume que persiste entre deploys).
RUN mkdir -p uploads/photos && chown -R node:node uploads
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/health || exit 1
CMD ["node", "dist/index.js"]
