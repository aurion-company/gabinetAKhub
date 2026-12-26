# ==========================================
# Dockerfile — GabinetAK HUB (Next.js Standalone Build)
# ==========================================

FROM node:20-alpine AS builder
RUN apk add --no-cache libc6-compat git openssl
WORKDIR /app

# O código vem do repositório configurado no Coolify (com acesso autorizado), sem baixar cópia pública
COPY . .
RUN test -f package.json || (echo "ERRO: código-fonte ausente. No Coolify, conecte a aplicação ao repositório do GitHub." && exit 1)

ENV NEXT_TELEMETRY_DISABLED=1

# Instala dependências (força --include=dev mesmo se Coolify passar NODE_ENV=production no build)
RUN NODE_ENV=development npm install --include=dev --legacy-peer-deps

# Executa prisma generate usando o binário local (Prisma 5) — nunca baixa Prisma 7
RUN if [ -d "./prisma" ]; then ./node_modules/.bin/prisma generate; fi

# Compila o Next.js (Gera a Home do Cidadão na rota / e o painel em /painel)
RUN NODE_ENV=production npm run build

# ==========================================
# 2. RUNNER DE PRODUÇÃO
# ==========================================
FROM node:20-alpine AS runner
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copia assets, schema/CLI do Prisma 5 e aplicação standalone gerada pelo Next.js
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

USER nextjs

EXPOSE 3000

CMD ["sh", "-c", "node ./node_modules/prisma/build/index.js db push --skip-generate || echo '[WARN] prisma db push falhou na inicializacao'; exec node server.js"]
