# Custom-Support-Marion

Construction logistics assistant for site teams: orders, deliveries, missing tools, and delivery dates. Mobile chat (Expo) + Fastify API with hybrid **SQL routing** and **RAG** fallback.

## Prerequisites

- [Node.js](https://nodejs.org/) 22+
- [pnpm](https://pnpm.io/) 10+
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Postgres + pgvector)
- [Ollama](https://ollama.com/) (optional, free local embeddings — recommended)

## Quick start

```bash
pnpm install
pnpm db:setup    # Docker Postgres + Ollama + migrate + seed
pnpm dev         # API (background) + Expo (foreground)
```

In the Expo terminal, press **`i`** for iOS simulator, **`a`** for Android, or scan the QR code.

Run API and mobile separately:

```bash
pnpm dev:api     # http://localhost:3000
pnpm dev:app     # Expo Metro
```

Stop everything:

```bash
pnpm stop
```

## Demo questions

After seeding, try asking Marion:

- *"Why no hammers on ORD-2024-001?"*
- *"What is the status of delivery DEL-2024-003?"*
- *"When is the next delivery for Riverside Tower?"*
- *"I have not receive DEL-2024-001"* → then *"When I receive the hammers"*

## Scripts

| Command | Purpose |
| -------- | ------- |
| `pnpm dev` | Start DB + Ollama + API + Expo |
| `pnpm stop` | Stop API, Expo, Ollama (dev), Docker Postgres |
| `pnpm check` | Lint + typecheck + test |
| `pnpm eval` | Run 10 fixed routing/answer eval cases (needs DB) |
| `pnpm db:setup` | First-time DB + seed |
| `pnpm db:reseed` | Re-run migrate + seed |
| `pnpm db:seed-rag` | Index FAQ files in `data/rag-sources/` for RAG inspection |
| `pnpm db:clear-chat` | Delete all conversations and messages |
| `pnpm codegen` | Export OpenAPI + regenerate typed client |
| `pnpm codegen:verify` | Codegen + typecheck api-client and mobile |
| `pnpm eas:build:preview` | EAS internal test build (iOS + Android APK) |
| `pnpm eas:build:preview:ios` | EAS preview build for iOS |
| `pnpm eas:build:preview:android` | EAS preview build for Android (APK) |
| `pnpm eas:submit:ios` | Submit latest iOS preview build to TestFlight |

## EAS test builds (Custom-Support-Marion)

One-time setup:

```bash
pnpm install
cd apps/chatmarion
pnpm eas:init                    # links expo.dev project; writes EAS project id
cp .env.example .env             # set EXPO_PUBLIC_API_URL to your deployed API
eas login
```

Create an [Expo access token](https://expo.dev/settings/access-tokens) and add GitHub secrets/variables:

| Name | Where | Purpose |
| ---- | ----- | ------- |
| `EXPO_TOKEN` | GitHub secret | EAS CLI auth in CI |
| `EAS_PROJECT_ID` | GitHub secret | Optional if `eas init` wrote it into `app.config.ts` |
| `EXPO_PUBLIC_API_URL` | GitHub variable | API URL baked into preview builds |
| `EXPO_ACCOUNT_OWNER` | GitHub variable | Your Expo account slug |

### Local preview build

```bash
# from repo root — runs codegen + typecheck first
pnpm eas:build:preview:android   # APK for sideload / internal sharing
pnpm eas:build:preview:ios       # internal iOS build (register test devices in expo.dev)
```

Install links appear on [expo.dev](https://expo.dev) under **Custom-Support-Marion → Builds**.

### CI pipeline

GitHub Actions workflow: [`.github/workflows/eas-build.yml`](.github/workflows/eas-build.yml)

1. Open **Actions → EAS Build (Custom-Support-Marion) → Run workflow**
2. Choose profile `preview` and platform `ios` / `android` / `all`
3. Optionally enable **Submit** to push iOS builds to TestFlight

Build profile `preview` uses **internal distribution** (Android APK, iOS ad hoc / TestFlight internal testers).

## Environment

Copy and edit:

```bash
cp apps/api/.env.example apps/api/.env
```

| Variable | Purpose | Local default |
| -------- | ------- | ------------- |
| `DATABASE_URL` | Postgres | `postgres://app:app@localhost:5432/custom_support_marion` |
| `EMBEDDING_PROVIDER` | `fake` / `ollama` / `openai` | `ollama` |
| `OLLAMA_BASE_URL` | Ollama HTTP API | `http://127.0.0.1:11434` |
| `OLLAMA_EMBED_MODEL` | Embedding model name | `nomic-embed-text` |
| `FAKE_LLM` | Template answers vs OpenAI chat | `true` |
| `OPENAI_API_KEY` | Required when `FAKE_LLM=false` | — |

### Ollama (local embeddings)

```bash
brew install ollama
ollama pull nomic-embed-text
```

Then set `EMBEDDING_PROVIDER=ollama` in `apps/api/.env` (already the default in `.env.example`).  
`pnpm db:setup` and `pnpm dev` call `scripts/ensure-ollama.sh`, which starts `ollama serve` if needed and pulls the model on first run.  
Use `EMBEDDING_PROVIDER=fake` for CI/tests without Ollama.

For physical device testing, set in `apps/chatmarion/.env`:

```
EXPO_PUBLIC_API_URL=http://YOUR_LAN_IP:3000
```

## Architecture

```
User message
  → greeting template
  → else structured SQL (ORD- / DEL- / site / follow-up)
  → else RAG (embed → pgvector → answer)
```

See [docs/ADR.md](docs/ADR.md), [docs/adr/rag.md](docs/adr/rag.md), and [docs/rag-inspection.md](docs/rag-inspection.md) for details.

## Repo layout

```
apps/
  api/           Fastify + Drizzle + RAG + logistics SQL
  chatmarion/    Expo mobile client
packages/
  api-client/    OpenAPI-generated typed HTTP client
  config/        Shared ESLint + TypeScript config
scripts/         dev.sh, stop.sh, ensure-db.sh, ensure-ollama.sh
docs/            Architecture decision records
```

## Eval suite

```bash
pnpm db:setup   # if not already seeded
pnpm eval
```

Runs 10 fixed questions and checks routing path (`greeting` / `sql` / `rag`) plus expected keywords in answers.

## API docs

Swagger UI: [http://localhost:3000/docs](http://localhost:3000/docs)

Health check: [http://localhost:3000/health](http://localhost:3000/health)

## Docker (API)

Build from the repo root:

```bash
docker build -f apps/api/Dockerfile -t marion-api .
docker run --rm -p 3000:3000 \
  -e DATABASE_URL=postgres://app:app@host.docker.internal:5432/custom_support_marion \
  -e FAKE_LLM=true \
  -e EMBEDDING_PROVIDER=fake \
  marion-api
```

Run migrations separately (`pnpm db:migrate`) before pointing the container at a fresh database.
