# Custom-Support-Marion — Architecture Decision Records (ADR)

This index links the main product and technical decisions in **Custom-Support-Marion**, split by area.

| Document | Scope |
| -------- | ----- |
| [RAG ADR](./adr/rag.md) | Embeddings, retrieval, chunking, hybrid SQL routing, LLM polish |
| [Backend ADR](./adr/backend.md) | Fastify API, Postgres/Drizzle, OpenAPI, dev workflow, tests |
| [Mobile ADR](./adr/mobile.md) | Expo client, FlashList, optimistic UI, networking |

---

## Product scope

**Marion** is a site-team assistant for construction logistics: orders, deliveries, missing tools, and delivery dates.

**Demo questions**

- *"Why did I not receive hammers on order ORD-2024-001?"*
- *"When is the next delivery for Riverside Tower?"*
- *"What is the status of delivery DEL-2024-003?"*

---

## System overview

```mermaid
flowchart TB
  subgraph mobile [chatmarion - Expo]
    UI[Chat UI]
    RQ[React Query]
    Client["@repo/api-client"]
    UI --> RQ --> Client
  end

  subgraph api [api - Fastify]
    Routes[conversations routes]
    Route{Message router}
    Struct[structured-lookup]
    RAG[RAG pipeline]
    Routes --> Route
    Route --> Struct
    Route --> RAG
  end

  subgraph db [PostgreSQL + pgvector]
    SQL[(orders / deliveries / assets)]
    Vectors[(documents / chunks)]
    Chat[(conversations / messages)]
  end

  Client -->|REST| Routes
  Struct --> SQL
  RAG --> Vectors
  Routes --> Chat
  Seed[seed-construction] --> SQL
  Seed -->|reindexKnowledgeBase| Vectors
```

---

## How to extend these ADRs

When making a significant decision, add an entry to the relevant doc with:

1. **Decision** — what was chosen
2. **Why** — constraints and rationale
3. **Trade-offs** — what you gave up
4. **Deferred** — what might come next

Keep entries factual and tied to files in the repo.
