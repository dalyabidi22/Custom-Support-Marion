import { client, db } from "./client.js";
import { chunks, documents } from "./schema.js";
import { indexAllRagSources } from "../rag/index-markdown.js";
import { eq, like } from "drizzle-orm";

async function clearFaqDocuments() {
  const faqDocs = await db
    .select({ id: documents.id })
    .from(documents)
    .where(like(documents.title, "%FAQ%"));

  for (const doc of faqDocs) {
    await db.delete(chunks).where(eq(chunks.documentId, doc.id));
    await db.delete(documents).where(eq(documents.id, doc.id));
  }
}

async function seedRagSources() {
  await clearFaqDocuments();
  const indexed = await indexAllRagSources();

  console.log(`Indexed ${indexed.length} FAQ document(s):`);
  for (const doc of indexed) {
    console.log(`  - ${doc.title} (${doc.chunkCount} chunks)`);
  }
}

seedRagSources()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await client.end();
  });
