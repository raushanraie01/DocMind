# DocuMind

DocuMind is a TypeScript and Express API for a document ingestion and semantic search service. The repository currently provides the API foundation, PostgreSQL connectivity, a health endpoint, and Drizzle schema definitions for documents and their chunks. Document upload, parsing, embedding generation, and search endpoints are not implemented yet.

## Requirements

- Node.js 20 or newer
- pnpm (the lockfile is `pnpm-lock.yaml`)
- Docker with Compose, or a PostgreSQL 16 database with the `vector` extension

## Local setup

1. Install dependencies:

   ```sh
   pnpm install
   ```

2. Create a local environment file:

   ```sh
   cp .env.example .env
   ```

3. Start PostgreSQL with pgvector:

   ```sh
   docker compose up -d db
   ```

   Compose publishes PostgreSQL on host port `5433`, with database `documind`, user `postgres`, and password `postgres`. Set `DATABASE_URL` in `.env` to `postgresql://postgres:postgres@localhost:5433/documind` to match this Compose service. The example environment file currently uses port `5432` and placeholder credentials, so update it for the local Compose setup.

4. Generate and apply schema migrations:

   ```sh
   pnpm db:generate
   pnpm db:migrate
   ```

5. Start the development server:

   ```sh
   pnpm dev
   ```

The API listens on `PORT` (default `5000`). Check `http://localhost:5000/api/health` for a database-backed health response.

## Environment variables

| Name | Purpose | Default / example |
| --- | --- | --- |
| `PORT` | HTTP server port | `5000` |
| `NODE_ENV` | Runtime environment label | `development` |
| `DATABASE_URL` | PostgreSQL connection URL; required | Set for your database |
| `CLIENT_BASE_URL` | Allowed CORS origin | `http://localhost:3000` |
| `OLLAMA_BASE_URL` | Ollama API base URL for embeddings and chat | `http://localhost:11434` |
| `OLLAMA_EMBEDDING_MODEL` | Ollama model used for embeddings | `nomic-embed-text` |
| `OLLAMA_CHAT_MODEL` | Ollama model used to write answers from retrieved document chunks | `llama3.2` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Documented for local database setup; Compose currently defines its own values | See `docker-compose.yml` |

## Commands

- `pnpm dev` — run the API with `tsx` watch mode.
- `pnpm build` — compile application TypeScript into `dist/`.
- `pnpm start` — run the compiled server.
- `pnpm db:generate` — generate Drizzle migrations from the schema.
- `pnpm db:migrate` — apply generated migrations.
- `pnpm db:studio` — open Drizzle Studio.

## Current API

- `GET /api/health` — checks PostgreSQL and returns HTTP 200 when reachable, or HTTP 503 when unavailable.
- `POST /api/documents/upload` — uploads a PDF using multipart form data with the `file` field. The response includes a document UUID.
- `POST /api/documents/:documentId/process` — extracts, chunks, embeds, and stores the uploaded PDF's content. Run this before searching it.
- `POST /api/search` — embeds a question with Ollama and returns the closest stored document chunks, ordered by cosine similarity. Send JSON with a required `query`, and optional `documentId` UUID and `limit` from 1 to 20 (default 5). Example: `{"query":"What is this document about?","limit":5}`.
- `POST /api/ask` — searches for relevant chunks and asks the Ollama chat model to answer from those excerpts. Send the same JSON as `/api/search`; the response includes `answer` and `sources`.

## Data model

- `documents` stores document name, file path, status, and creation time.
- `document_chunks` stores chunk text, its index, an optional 768-dimensional vector embedding, and creation time. Each chunk references a document and is deleted when its parent document is deleted.
- `docker/init.sql` enables the PostgreSQL `vector` extension for a fresh Compose database volume.

Drizzle reads schema exports from `src/db/schema/index.ts`. Its settings are in `drizzle.config.ts`; generated migrations go in `drizzle/`.
