# RAG source documents

Static FAQ and policy text used to **inspect and demo Marion's RAG path** (embed → pgvector retrieve → answer).

These files are **not** construction logistics SQL data. Questions about `ORD-` / `DEL-` / site names still route to SQL. Questions about returns, support hours, or depot pickup route here.

## Source files

| File | Topic |
| ---- | ----- |
| `marion-return-policy.faq.md` | Returns, 90-day window, RA#, exceptions |
| `marion-customer-support.faq.md` | Phone numbers, hours, chat, text |
| `marion-delivery-schedule.faq.md` | Delivery days, Sunday availability, scheduling |

## Indexing

```bash
pnpm db:up
pnpm db:seed          # includes FAQ + logistics re-index
# or FAQ only:
pnpm db:seed-rag
```

## Try in Marion chat

- *"How many days do I have to return an item to Marion?"*
- *"What is the Marion customer support phone number?"*
- *"Can I return an online order at a depot?"*
- *"Is Sunday available for delivery?"*
- *"How do I contact equipment delivery support?"*

See [docs/rag-inspection.md](../docs/rag-inspection.md) for the full inspection guide.
