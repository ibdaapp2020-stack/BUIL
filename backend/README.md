# Kammut AI Backend

Node.js + Express API for architectural plan analysis and BOQ generation.

## Stack

- **Runtime:** Node.js 22 LTS
- **Framework:** Express + TypeScript
- **Database:** PostgreSQL (Neon prod / Docker local) + Drizzle ORM
- **Queue:** Redis + BullMQ (**queue only — NO caching**)
- **AI:** Claude Vision API (test mode without key)
- **Exports:** pdfmake (PDF RTL Hebrew), ExcelJS (RTL xlsx)
- **Auth:** JWT + bcrypt
- **Billing:** Stripe subscriptions

## Quick start

Windows commands for Mock, local Postgres, and the API are in the repository root `README.md`.

```bash
cd backend
node scripts/ensure-local-env.mjs
npm install

# Postgres on host port 5469 and Redis on 6369. Does not start db-push.
docker compose up -d postgres redis
npm run migrate:local
npm start
```

## Environment

See `.env.example`. Key vars:

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection |
| `REDIS_URL` | BullMQ only (not cache) |
| `VISION_TEST_MODE=true` | Simulated vision without Claude key |
| `CLAUDE_API_KEY` | Anthropic API for production vision |
| `UPLOADS_DIR` | Local filesystem for plans/exports |

## NO CACHING

Redis is used **exclusively** for BullMQ job queues. Results are persisted in PostgreSQL and the local filesystem per job. Do not add Redis caching layers.

## DWG conversion

Install [ODA File Converter](https://www.opendesign.com/guestfiles/oda_file_converter) or set `DWG_CONVERTER_CMD`. Without it, DWG uploads return HTTP 422 with a clear error.

## NPM scripts

| Script | Description |
|--------|-------------|
| `yarn start` | Dev API server |
| `yarn worker:start` | Background workers |
| `yarn build` | Compile TypeScript |
| `yarn migrate` | Drizzle migrations |
| `yarn test` | Jest calculation tests |
| `yarn seed` | Seed users + rules |
| `yarn seed:files` | Copy dev_samples to uploads |

## Docker

```bash
docker compose up --build
```

Services: `backend`, `worker`, `postgres`, `redis`.

## Virus scanning

Production deployments should scan uploads with ClamAV or similar before processing. Not included in MVP — document in ops runbook.

## API docs

See `../docs/api-examples.md` and `../docs/postman_collection.json`.

## Developer checklist

```bash
cd backend && cp .env.example .env && yarn && docker compose up -d postgres redis
psql postgresql://kammut:kammut@localhost:5432/kammut -f migrations/0000_init.sql
yarn seed && yarn start
# new terminal:
yarn worker:start
curl http://localhost:4000/health
```
