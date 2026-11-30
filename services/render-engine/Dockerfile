FROM mcr.microsoft.com/playwright:v1.50.0-noble

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    fonts-noto \
    && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

WORKDIR /app

COPY package.json pnpm-workspace.yaml ./
COPY packages/creative-schema ./packages/creative-schema
COPY services/render-engine ./services/render-engine

RUN pnpm install --filter @figotomasyon/render-engine... --no-frozen-lockfile

WORKDIR /app/services/render-engine

EXPOSE 8002

CMD ["pnpm", "exec", "tsx", "src/index.ts"]
