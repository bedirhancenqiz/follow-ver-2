# syntax=docker/dockerfile:1

# ---- deps: bagimliliklar (build icin dev dahil) ----
FROM node:20.19.2-alpine AS deps
WORKDIR /app
# Prisma'nin schema engine binary'si musl/openssl gerektirir.
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
RUN npm ci

# ---- build: prisma client + next build (standalone cikti) ----
FROM node:20.19.2-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Derleme sirasinda veritabanina baglanilmaz, ama src/lib/prisma.ts adres yoksa import aninda
# hata verir. Yalnizca bu asamada gecerli, hicbir yere baglanmayan yer tutucu bir adres verilir;
# calisma zamanindaki gercek adres compose'dan gelir.
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build
# public/ depoda yok (statik dosya kullanilmiyor); runner asamasindaki COPY bos klasor ister.
RUN mkdir -p public && npx prisma generate && npm run build

# ---- runner: yalnizca calisma zamani ----
FROM node:20.19.2-alpine AS runner
WORKDIR /app
RUN apk add --no-cache openssl

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Sunucu internete cikmaz: prisma CLI'nin surum/telemetri sorgusu (checkpoint) kapatilir,
# aksi halde her acilista disari baglanmayi dener.
ENV CHECKPOINT_DISABLE=1
ENV PRISMA_HIDE_UPDATE_MESSAGE=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV UPLOAD_DIR=/data/uploads

RUN addgroup -S app && adduser -S app -G app

# next.config.ts'teki output:"standalone" ile izlenen bagimliliklar buraya gelir.
# Next'in urettigi standalone/server.js kullanilmaz: Socket.io ile ayni portu paylasan
# kendi custom server'imiz (server.ts) calisir. tsx, @auth/core ve prisma CLI de
# outputFileTracingIncludes ile bu node_modules icine dahil edilmistir.
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public

# Custom server tsx ile TypeScript kaynagindan calisir; uygulamanin kendisi .next'ten servis edilir.
COPY --from=build --chown=app:app /app/server.ts ./server.ts
COPY --from=build --chown=app:app /app/src ./src
COPY --from=build --chown=app:app /app/tsconfig.json ./tsconfig.json
COPY --from=build --chown=app:app /app/next.config.ts ./next.config.ts

# Acilista `prisma migrate deploy` icin sema ve migration'lar.
COPY --from=build --chown=app:app /app/prisma ./prisma
COPY --from=build --chown=app:app /app/prisma.config.ts ./prisma.config.ts
COPY --from=build --chown=app:app /app/scripts/ensure-app-role.mjs ./scripts/ensure-app-role.mjs

COPY --chown=app:app docker/docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh \
    && mkdir -p /data/uploads/avatars /data/uploads/attachments \
    && chown -R app:app /data

USER app
EXPOSE 3000
VOLUME ["/data/uploads"]

# Konteyner disina port yayinlanmaz; saglik kontrolu konteyner icinden yapilir.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]
