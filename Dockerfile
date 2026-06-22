FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Prisma motorunu indirirken kurumsal SSL kesintisini atla
RUN NODE_TLS_REJECT_UNAUTHORIZED=0 npx prisma generate
# next build, eksik SWC musl binary'sini indirebilsin diye TLS bypass + telemetry kapalı
ENV NEXT_TELEMETRY_DISABLED=1
RUN NODE_TLS_REJECT_UNAUTHORIZED=0 npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Prisma runtime'da openssl sürümünü tespit edemiyor; doğru (openssl 3.0) motoru zorla
ENV PRISMA_QUERY_ENGINE_LIBRARY=/app/node_modules/.prisma/client/libquery_engine-linux-musl-openssl-3.0.x.so.node
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3000
CMD ["node", "server.js"]
