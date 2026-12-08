FROM node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY src ./src
COPY public ./public
COPY migrations ./migrations
COPY scripts ./scripts

RUN chown -R node:node /app
USER node

EXPOSE 8096
CMD ["node", "src/app.js"]
