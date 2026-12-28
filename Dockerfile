# Multi-stage build: API bundle + static web build in one small image.
FROM node:22-bookworm-slim AS build
RUN corepack enable && corepack prepare pnpm@12 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile
COPY packages packages
COPY apps apps
RUN pnpm --filter @albatros/api exec prisma generate && pnpm build
RUN pnpm --filter @albatros/api --prod deploy /out/api

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=4100 HOST=0.0.0.0 WEB_DIST=/app/web UPLOAD_DIR=/data/uploads
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/* \
 && useradd -r -u 10001 albatros && mkdir -p /data/uploads && chown -R albatros /data
WORKDIR /app
COPY --from=build /out/api /app/api
COPY --from=build /app/apps/api/dist /app/api/dist
COPY --from=build /app/apps/api/prisma /app/api/prisma
COPY --from=build /app/apps/web/dist /app/web
USER albatros
EXPOSE 4100
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:4100/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
WORKDIR /app/api
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
