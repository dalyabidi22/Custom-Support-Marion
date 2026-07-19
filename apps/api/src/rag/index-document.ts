import { embedMany } from "./embed.js";
import { db } from "../db/client.js";
import { chunks } from "../db/schema.js";

export async function indexDocumentContent(
  documentId: string,
  paragraphs: string[],
) {
  const embeddings = await embedMany(paragraphs);

  for (let index = 0; index < paragraphs.length; index++) {
    const content = paragraphs[index];
    const embedding = embeddings[index];
    if (!content || !embedding) continue;

    await db.insert(chunks).values({
      documentId,
      content,
      chunkIndex: index,
      embedding,
    });
  }
}
