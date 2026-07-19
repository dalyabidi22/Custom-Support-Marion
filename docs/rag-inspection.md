# RAG inspection guide

How to explore Marion's **RAG path** using FAQ documents in `data/rag-sources/`.

## What RAG does here

```
User question (no ORD-/DEL-/site match)
  → embed question (Ollama / OpenAI / fake)
  → pgvector similarity search (top 5 chunks)
  → confidence gate (min similarity 0.48 with real embeddings)
  → generate answer (OpenAI or fake template)
  → return answer + sources[]
```

Structured logistics questions **skip RAG** and hit SQL instead. FAQ content is designed for questions that do **not** match order/delivery IDs.

## Source files

| File | Topic |
| ---- | ----- |
| `data/rag-sources/marion-return-policy.faq.md` | Returns, 90-day window, RA#, exceptions |
| `data/rag-sources/marion-customer-support.faq.md` | Phone numbers, hours, chat, text |

Each `##` section becomes one or more **chunks** in the `chunks` table with its own embedding.

## Index the FAQ

```bash
pnpm db:up
pnpm db:seed-rag        # FAQ only (keeps logistics SQL data)
# or full reseed (logistics + FAQ):
pnpm db:reseed
```

## Demo questions (RAG path)

Ask Marion in the mobile app or via API:

| Question | Expected topic in answer |
| -------- | ------------------------ |
| How many days do I have to return something to Marion? | 90 days |
| What is the Marion customer support phone number? | 1-800-628-0525 |
| Can I return an online order at a depot? | any Marion partner depot, 90 days |
| How do I contact equipment delivery support? | 1-800-759-2054 |
| What number do I text for support? | 84322 |

## Inspect via API

```bash
# Create conversation
CONV=$(curl -s -X POST http://localhost:3000/conversations \
  -H 'Content-Type: application/json' -d '{}' | jq -r .id)

# Ask a RAG question
curl -s -X POST "http://localhost:3000/conversations/$CONV/messages" \
  -H 'Content-Type: application/json' \
  -d '{"message":"How long do I have to return an item to Marion?"}' | jq
```

Check `sources` in the response — each entry is a retrieved chunk (`documentId`, `title`, `content`).

## Inspect in the database

```sql
-- List indexed documents
SELECT id, title, left(content, 80) FROM documents;

-- Count chunks per document
SELECT d.title, count(c.id) AS chunks
FROM documents d
JOIN chunks c ON c.document_id = d.id
GROUP BY d.title;

-- Sample chunk text
SELECT d.title, c.chunk_index, left(c.content, 120)
FROM chunks c
JOIN documents d ON d.id = c.document_id
WHERE d.title ILIKE '%return%'
ORDER BY c.chunk_index;
```

## Code map

| File | Role |
| ---- | ---- |
| `apps/api/src/rag/index-markdown.ts` | Read `.faq.md` files, chunk by `##` section, embed |
| `apps/api/src/rag/index-document.ts` | Insert chunks + embeddings |
| `apps/api/src/rag/embed.ts` | Text → vector |
| `apps/api/src/rag/retrieve.ts` | Cosine search + confidence filter |
| `apps/api/src/rag/answer.ts` | LLM / fake answer from retrieved context |
| `apps/api/src/chat/route-message.ts` | Routes greeting → SQL → RAG |

## Environment tips

| Setting | Effect on RAG inspection |
| ------- | ------------------------ |
| `EMBEDDING_PROVIDER=ollama` | Real semantic search (recommended) |
| `EMBEDDING_PROVIDER=fake` | Hash vectors; low threshold; less realistic |
| `FAKE_LLM=true` | Returns first matching chunk sentences, no OpenAI cost |
| `FAKE_LLM=false` | Natural-language answers; needs `OPENAI_API_KEY` |

After changing embedding provider: `pnpm db:reseed` to re-embed all chunks.

## Compare RAG vs SQL

| Message | Path | Why |
| ------- | ---- | --- |
| `ORD-2024-001` | SQL | Order ID detected |
| `Why no hammers on ORD-2024-001?` | SQL | Order ID in message |
| `How long to return to Marion?` | RAG | No logistics entity |
| `hello` | Greeting | Short-circuit |

See also [docs/adr/rag.md](./adr/rag.md).
