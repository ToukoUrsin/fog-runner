FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ web/
# the attract screen's run-length line is read from the measured numbers at build time
COPY numbers.json ./
# the test builds' bot hook (web/src/main.ts, Task 34) imports scripts/bots.ts, so the bundler must see it
COPY scripts/ scripts/
RUN npx vite build web

FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY server/ server/
# the server replays runs through the game's own rules (Node type stripping, Node 22.18+)
COPY web/src/engine.ts web/src/record.ts web/src/daily.ts web/src/rows.ts web/src/pairing.ts web/src/pings.ts web/src/tally.ts web/src/calls.ts web/src/
COPY --from=build /app/web/dist web/dist
ENV PORT=8080 WEB_ROOT=/app/web/dist DATA_DIR=/data
EXPOSE 8080
CMD ["node", "server/server.mjs"]
