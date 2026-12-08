# syntax=docker/dockerfile:1
# Any app in apps/ as a container image (SHIP-1): "bun scripts/image.ts <app>", or docker build --build-arg APP=<app> .
# Two layers matter. The first, Bun and the app's production dependencies, changes only with the lockfile or a
# package.json; the second, the built app and the sources its "cms" commands read, is all a deploy of new code changes.

ARG BUN_VERSION=1.4.4

# The package files alone, so the dependency layers are kept while only code changes.
FROM oven/bun:${BUN_VERSION} AS manifests
WORKDIR /context
COPY . .
RUN mkdir /manifests && cp package.json bun.lock /manifests/ \
  && find packages apps -mindepth 2 -maxdepth 2 -name package.json -exec cp --parents {} /manifests/ \;

FROM oven/bun:${BUN_VERSION} AS build
ARG APP
WORKDIR /app
COPY --from=manifests /manifests/ ./
RUN bun install --frozen-lockfile
COPY . .
RUN test -n "$APP" && cd apps/$APP && bun run build
# What the image takes besides its dependencies: the built app, the app's sources and the packages' (its "cms" commands
# run from them), and nothing git ignores.
RUN mkdir -p /out/apps && cp -r packages /out/ && cp -r apps/$APP /out/apps/ && find /out -name node_modules -prune -exec rm -rf {} +

FROM oven/bun:${BUN_VERSION} AS dependencies
ARG APP
WORKDIR /app
COPY --from=manifests /manifests/ ./
RUN bun install --frozen-lockfile --production --filter "$APP" && rm -rf /root/.bun/install/cache

FROM dependencies
ARG APP
COPY --from=build --chown=bun:bun /out/ ./
# The deploy's migrate step runs "cms migrate" in this image (SHIP-4).
RUN printf '#!/bin/sh\nexec bun /app/packages/core/src/cli.ts "$@"\n' > /usr/local/bin/cms && chmod +x /usr/local/bin/cms
WORKDIR /app/apps/$APP
USER bun
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
# Alive while it runs (ADMIT-3); a platform's readiness probe asks /_cms/ready.
HEALTHCHECK --interval=10s --timeout=2s --start-period=20s CMD ["bun", "-e", "fetch('http://localhost:' + process.env.PORT + '/_cms/live').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["bun", "dist/server/node.js"]
