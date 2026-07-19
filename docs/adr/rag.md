# Custom-Support-Marion — RAG ADR

Architecture decisions for retrieval, embeddings, answer generation, and hybrid SQL routing in **Custom-Support-Marion**.

See also: [Backend ADR](./backend.md) · [Mobile ADR](./mobile.md) · [ADR index](../ADR.md)

---

## Product context

Marion is a construction logistics assistant: orders, deliveries, missing tools, and delivery dates. RAG explains operational history using indexed narratives built from SQL data.

**Demo questions the seed is designed for**

- *"Why did I not receive hammers on order ORD-2024-001?"*
- *"When is the next delivery for Riverside Tower?"*
- *"What is the status of delivery DEL-2024-003?"*

---

## RAG pipeline

### Decision: Embed → retrieve → generate, all in-process

```
User message
  → route (greeting / structured SQL / RAG)
  → embed (Ollama, OpenAI, or fake)          [RAG path only]
  → retrieve top-K chunks (pgvector)         [RAG path only]
  → generate answer (OpenAI chat or fake)
  → persist user + assistant messages with sources
```

**Modules**

| File | Responsibility |
| ---- | -------------- |
| `embed-config.ts` | Provider selection + dimensions |
| `embed.ts` | Text → 768-dim vector |
| `retrieve.ts` | Vector search, similarity threshold, top 5 |
| `answer.ts` | LLM answer from retrieved or structured context |
| `index-document.ts` | Chunk + embed paragraphs at index time |

**Embedding providers** (`EMBEDDING_PROVIDER`):

| Provider | Model (default) | Cost |
| -------- | --------------- | ---- |
| `ollama` | `nomic-embed-text` | Free, local |
| `fake` | hash-based | Free, CI/dev only |
| `openai` | `text-embedding-3-small` @ 768 dims | Paid |

**Chat model:** `gpt-4o-mini` when `FAKE_LLM=false` (configurable via `OPENAI_CHAT_MODEL`)

---

## Hybrid SQL routing + LLM polish

### Decision: Structured SQL lookup before RAG for known entities

Message routing in `conversations.ts`:

1. **Greeting** → fixed intro template (no embed, no retrieve)
2. **Structured entity** → SQL lookup → LLM polish (or template when `FAKE_LLM=true`)
3. **Else** → embed → retrieve → generate

**Entity detection** (`logistics/parse-entities.ts`, `structured-lookup.ts`):

| Pattern | Example | Loader |
| ------- | ------- | ------ |
| `ORD-YYYY-NNN` | `ORD-2024-001` | `loadOrderContext()` |
| `DEL-YYYY-NNN` | `DEL-2024-003` | `loadDeliveryContext()` |
| Site name in message | `Riverside Tower` | `findSiteNameInMessage()` → `loadSiteContext()` |

Priority: order number → delivery number → site name (first match wins).

**Follow-up context:** When the current message has no entity ID, Marion scans recent conversation history for the last `ORD-`, `DEL-`, or site name and treats timing/asset/pronoun questions as follow-ups (e.g. *"When I receive the hammers"* after discussing `DEL-2024-001`).

**Why**

- Exact IDs and site names need authoritative SQL data, not fuzzy vector search.
- Template answers (`buildOrderAnswer`, `buildDeliveryAnswer`, `buildSiteAnswer`) give deterministic dev/CI behavior.
- When `FAKE_LLM=false`, structured context is passed to OpenAI for natural-language polish (`generateAnswerFromStructured`).

**Key files**

| File | Role |
| ---- | ---- |
| `logistics/order-context.ts` | Order + lines + delivery details |
| `logistics/delivery-context.ts` | Single delivery + items |
| `logistics/site-context.ts` | All orders for a site |
| `logistics/format-context.ts` | SQL → LLM context blocks + index chunks |
| `logistics/structured-lookup.ts` | Orchestrates detection + answer |

**Trade-off**

- Site-name routing matches any message containing a known site string (may skip RAG for broad site questions). Acceptable for MVP demo scope.

---

## Chunking strategy

### Decision: One chunk per delivery line (plus order summary)

At seed time, `buildOrderIndexChunks()` in `format-context.ts` produces:

1. One **order summary** chunk (status, ordered items)
2. One chunk **per delivery line item** (delivery metadata + item quantities/status/issue)

Indexed via `indexDocumentContent(doc.id, chunks)` — each paragraph gets its own embedding.

**Why**

- Smaller, focused chunks improve retrieval for specific asset/delivery questions.
- A single giant order document buried line-item details in one vector.

**Trade-off**

- More chunks per order → more embedding calls at seed time. Re-index runs on seed only (`reindexKnowledgeBase()`).

---

## Ollama for free local embeddings

**Default:** `EMBEDDING_PROVIDER=ollama` with `nomic-embed-text` (768 dimensions).

```bash
brew install ollama   # one-time
pnpm db:setup         # starts Ollama + Postgres, pulls model, seeds
pnpm dev              # also auto-starts ollama serve if needed
```

`scripts/ensure-ollama.sh` starts `ollama serve`, pulls the model on first run, and stops dev-started Ollama on exit.

**Why:** Real semantic search without OpenAI billing; runs fully on-device.

**Trade-off:** Requires Ollama installed; first pull downloads ~300MB. Re-seed after switching provider: `pnpm db:reseed`.

---

## Fake providers for CI

Embeddings and answers are configured **separately**:

| Variable | Controls |
| -------- | -------- |
| `EMBEDDING_PROVIDER` | `fake` / `ollama` / `openai` |
| `FAKE_LLM` | Fake vs OpenAI **answers** only |

When `EMBEDDING_PROVIDER=fake`: hash-based vectors; similarity threshold lowered to `0.05` (vs `0.3`).

When `FAKE_LLM=true`: structured path uses SQL templates; RAG path uses `buildFakeAnswer()`.

**Why:** CI runs fully offline. Local dev can use Ollama embeddings + fake answers without OpenAI chat costs.

---

## Greeting short-circuit

Messages matching `^(hi|hello|hey|bonjour|salut)` bypass retrieval and structured lookup:

> *"Hello! I'm Marion, your construction logistics assistant…"*

**Why:** Greetings have no logistics context; vector search returned irrelevant chunks.

---

## Sources on assistant messages

Each assistant reply can include `sources: { documentId, title, content }[]` stored as jsonb.

- **Structured path:** sources are empty (data came from SQL, not chunks).
- **RAG path:** sources populated from retrieved chunks.
- **Mobile UI:** source citation cards are hidden; sources remain in API/DB for audit.

---

## SQL + RAG data model

| Layer | Tables | Role |
| ----- | ------ | ---- |
| RAG | `documents`, `chunks` | Indexed text + 768-dim embeddings |
| Logistics | `assets`, `orders`, `order_lines`, `deliveries`, `delivery_lines` | Source of truth |
| Chat | `conversations`, `messages` | History + sources |

SQL tables are authoritative. RAG documents are narratives built at seed from SQL joins.

**Trade-off:** Data duplicated (SQL + indexed text). Re-index only on seed, not on every data change.

---

## RAG architecture diagram

```mermaid
flowchart TB
  Msg[User message]
  Greet{Greeting?}
  Struct{Entity match?}
  SQL[SQL loaders]
  Fmt[format-context]
  LLM[generateAnswerFromStructured]
  Embed[embed.ts]
  Retrieve[retrieve.ts]
  Gen[generateAnswer]

  Msg --> Greet
  Greet -->|yes| Template[Greeting template]
  Greet -->|no| Struct
  Struct -->|ORD/DEL/site| SQL --> Fmt --> LLM
  Struct -->|no| Embed --> Retrieve --> Gen
```

---

## Deferred (RAG)

| Item | Status |
| ---- | ------ |
| Claude / Anthropic for answers | Not built |
| Real-time streaming responses | Not built |
| Re-index on operational data changes | Only on seed |
| RAG eval suite / accuracy metrics | Not built |
| Fuzzy site-name resolution beyond DB substring match | Not built |

---

## RAG environment variables

| Variable | Purpose | Default |
| -------- | ------- | ------- |
| `EMBEDDING_PROVIDER` | `fake`, `ollama`, or `openai` | `ollama` |
| `OLLAMA_BASE_URL` | Ollama API base URL | `http://127.0.0.1:11434` |
| `OLLAMA_EMBED_MODEL` | Ollama embedding model | `nomic-embed-text` |
| `FAKE_LLM` | Fake vs OpenAI **answers** | `true` for local dev |
| `OPENAI_API_KEY` | Required when `FAKE_LLM=false` or `openai` | — |
| `OPENAI_CHAT_MODEL` | Chat completion model | `gpt-4o-mini` |
| `OPENAI_EMBED_MODEL` | OpenAI embedding model | `text-embedding-3-small` |
