# --- build ---
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY drizzle.config.ts tsconfig.json ./
COPY src ./src
RUN npm run build

# --- runtime ---
FROM node:22-alpine
WORKDIR /app

# poppler: pdftoppm for large PDF → JPEG; vips: sharp native deps
RUN apk add --no-cache poppler-utils vips

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm rebuild sharp

COPY --from=builder /app/dist ./dist
COPY src/config/engineering_rules ./dist/config/engineering_rules
COPY src/assets/fonts ./dist/assets/fonts

RUN mkdir -p /var/www/kammut/uploads

ENV NODE_ENV=production
ENV PORT=4000
ENV UPLOADS_DIR=/var/www/kammut/uploads

EXPOSE 4000
CMD ["node", "dist/server.js"]
