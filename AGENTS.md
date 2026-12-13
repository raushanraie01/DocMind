# Agent guide

## Project context

DocuMind is an early-stage TypeScript/Node.js API for document ingestion and semantic search. The current implementation is infrastructure and schema only: Express startup, PostgreSQL connectivity through `pg` and Drizzle, a database-backed health endpoint, and document/chunk table definitions. Do not describe or assume upload, parsing, embedding generation, or semantic search behavior exists unless it is implemented in the source.

## Layout

- `src/server.ts` — connects to the database, starts the HTTP server, and handles shutdown.
- `src/app.ts` — configures Express middleware, CORS, routes, and error handling.
- `src/config/env.ts` — loads `.env` and validates runtime configuration.
- `src/config/db.ts` — shared PostgreSQL pool, Drizzle client, and connection check.
- `src/routes/`, `src/controllers/`, `src/middleware/` — HTTP endpoint and request handling.
- `src/db/schema/` — Drizzle table definitions and schema barrel export.
- `drizzle.config.ts` — Drizzle Kit configuration; schema path is `src/db/schema/index.ts`, output is `drizzle/`, dialect is PostgreSQL.
- `docker-compose.yml`, `docker/init.sql` — local PostgreSQL 16 with pgvector setup.

## Conventions and important details

- The package is ESM (`"type": "module"`) and TypeScript uses `NodeNext`; application imports use `.js` suffixes. Drizzle schema modules use `.ts` suffixes with `allowImportingTsExtensions` and `rewriteRelativeImportExtensions` so Drizzle Kit can load source schemas and TypeScript rewrites those paths for compiled output.
- Keep application source under `src/`. `tsconfig.json` sets `rootDir` to `src` and compiles to `dist`.
- Runtime config requires `DATABASE_URL`; `PORT` defaults to 5000 and `CLIENT_BASE_URL` defaults to `http://localhost:3000`.
- Drizzle Kit loads `.env` from `drizzle.config.ts` and fails with a clear message when `DATABASE_URL` is absent.
- Docker Compose maps host port `5433` to container port `5432`, using database `documind`, user `postgres`, and password `postgres`. `.env.example` currently has a placeholder URL on port `5432`; adjust the local `DATABASE_URL` to `postgresql://postgres:postgres@localhost:5433/documind` when using Compose.
- The vector column uses 768 dimensions for Ollama's `nomic-embed-text` embeddings, and `docker/init.sql` enables `vector`. The init script only runs when PostgreSQL initializes a fresh data volume; existing volumes may need the extension enabled separately.
- Schema exports must be added to `src/db/schema/index.ts` so Drizzle Kit discovers them.

## Useful commands

- `pnpm install`
- `pnpm dev`
- `pnpm build`
- `pnpm start`
- `pnpm db:generate`
- `pnpm db:migrate`
- `pnpm db:studio`
- `docker compose up -d db`

When changing database schemas, update the Drizzle schema and generate a migration. Keep migrations in `drizzle/` and avoid editing generated files unless the task specifically requires it. Keep `.env` secrets out of commits; `.env.example` is the shareable template.
