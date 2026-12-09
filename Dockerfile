FROM node:24-alpine

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

RUN mkdir -p /player && chown -R node:node /player /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
USER node
EXPOSE 3001

CMD ["sh", "-c", "find /player -mindepth 1 -maxdepth 1 -exec rm -rf {} + && cp -a /app/dist/. /player/ && exec pnpm exec tsx server/index.ts"]
