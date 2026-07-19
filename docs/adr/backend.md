# Custom-Support-Marion — Backend ADR

Architecture decisions for the **apps/api** Fastify backend, database, API contract, and developer workflow.

See also: [RAG ADR](./rag.md) · [Mobile ADR](./mobile.md) · [ADR index](../ADR.md)

---

## Repository layout

### Decision: pnpm monorepo with Turborepo

```
apps/
  api/           Fastify backend + RAG + Drizzle
  chatmarion/    Expo mobile client
packages/
  api-client/    OpenAPI-generated typed HTTP client
  config/        Shared ESLint + TypeScript config
```

**Why:** One repo, shared types, Turbo orchestrates `dev`, `test`, `lint`, and `typecheck`.

---

## Backend stack

### Decision: Fastify + Zod + OpenAPI (via `fastify-type-provider-zod`)

Zod schemas serve as validation, OpenAPI spec generation (Swagger UI at `/docs`), and codegen input.

**Key files**

- `apps/api/src/app.ts` — Fastify + Swagger setup
- `apps/api/src/routes/conversations.ts` — chat endpoints + message routing
- `apps/api/scripts/export-openapi.ts` — offline OpenAPI export

---

### Decision: Conversations REST API (not a single `/chat` endpoint)

| Method | Path | Purpose |
| ------ | ---- | ------- |
| `GET` | `/conversations` | List conversations |
| `POST` | `/conversations` | Create conversation |
| `GET` | `/conversations/:id` | Load messages |
| `POST` | `/conversations/:id/messages` | Send message → route → persist reply |

**Why:** Persisted messages with optional `sources` (jsonb), auto title from first message, REST maps to React Query.

---

### Decision: No authentication in MVP

API is open on `localhost:3000` with no user/org/session layer.

**Deferred:** Clerk (or similar) for auth, org scoping, per-site data isolation.

---

## Database

### Decision: PostgreSQL + pgvector + Drizzle ORM

Postgres holds relational logistics data, vector embeddings, and chat history in one database.

**Schema**

| Layer | Tables | Role |
| ----- | ------ | ---- |
| RAG | `documents`, `chunks` | Indexed text + 768-dim embeddings |
| Logistics | `assets`, `orders`, `order_lines`, `deliveries`, `delivery_lines` | Operational source of truth |
| Chat | `conversations`, `messages` | Chat history + sources |

Docker Compose: `pgvector/pgvector:pg16` (matches CI).

**Key files**

- `apps/api/src/db/schema.ts` — Drizzle schema
- `apps/api/src/db/seed-construction.ts` — demo data + `reindexKnowledgeBase()`
- `apps/api/drizzle/` — SQL migrations

---

## Logistics modules

Structured lookup lives under `apps/api/src/logistics/`:

| Module | Purpose |
| ------ | ------- |
| `order-context.ts` | Load full order context from SQL |
| `delivery-context.ts` | Load delivery + line items |
| `site-context.ts` | Match site names + load site orders |
| `parse-entities.ts` | Parse `ORD-`, `DEL-` from messages |
| `order-answer.ts` | Template answers for orders |
| `delivery-answer.ts` | Template answers for deliveries |
| `site-answer.ts` | Template answers for sites |
| `structured-lookup.ts` | Route orchestration |

See [RAG ADR](./rag.md) for hybrid SQL + LLM routing details.

---

## API client contract

### Decision: OpenAPI → `openapi-typescript` → `openapi-fetch`

```bash
pnpm openapi    # export spec from Fastify
pnpm codegen    # openapi + generate types
```

Generated artifacts (committed):

- `packages/api-client/openapi.json`
- `packages/api-client/src/generated/types.ts`

**Why:** Mobile imports `createApiClient(baseUrl)` with full typing. CI fails on drift.

---

## Developer experience

### Decision: One command to start everything

```bash
pnpm dev   # docker db + ollama + api (background) + expo start (foreground)
```

| Script | Purpose |
| ------ | ------- |
| `pnpm db:setup` | Docker Postgres + Ollama + migrate + seed |
| `pnpm db:reseed` | Same as db:setup |
| `scripts/dev.sh` | API in background, Expo in foreground (keyboard shortcuts work) |
| `scripts/ensure-db.sh` | Start Postgres if not running |
| `scripts/ensure-ollama.sh` | Start Ollama if `EMBEDDING_PROVIDER=ollama` |

**Why not Turbo for `pnpm dev`:** Turbo prefixes logs and does not forward stdin to Expo (`i` / `a` / `w` keys).

**Prerequisite:** Docker Desktop running before db commands.

---

### Decision: `pnpm check` as the quality gate

```bash
pnpm check   # lint + typecheck + test
```

CI: Postgres service container, migrations, OpenAPI drift check, `EMBEDDING_PROVIDER=fake`, `FAKE_LLM=true`.

---

## Testing strategy (API)

| Runner | Notes |
| ------ | ----- |
| Vitest | Route tests via `app.inject()`; RAG + logistics unit tests; real DB |

**API test env:** `vitest.setup.ts` loads `.env.test`, defaults `FAKE_LLM=true`.

Integration-style tests seed documents/chunks and assert full round-trip behavior.

---

## Backend environment variables

| Variable | Purpose | Default |
| -------- | ------- | ------- |
| `DATABASE_URL` | Postgres connection | `postgres://app:app@localhost:5432/custom_support_marion` |
| `EMBEDDING_PROVIDER` | See [RAG ADR](./rag.md) | `ollama` |
| `FAKE_LLM` | See [RAG ADR](./rag.md) | `true` |
| `OPENAI_API_KEY` | OpenAI when needed | — |
| `PORT` | API listen port | `3000` |

---

## Deferred (backend)

| Item | Status |
| ---- | ------ |
| User authentication | Not built |
| Re-index on operational data changes | Only on seed |
| README at repo root | Not yet written |
