import { sql, cosineDistance, desc, gt } from "drizzle-orm";
import { db } from "../db/client.js";
import { chunks, documents } from "../db/schema.js";
import { resolveEmbeddingProvider } from "./embed-config.js";

export type RetrievedChunk = {
  content: string;
  documentId: string;
  title: string;
  similarity: number;
};

function minSimilarity() {
  return resolveEmbeddingProvider() === "fake" ? 0.05 : 0.3;
}

/** Top match must clear this bar before Marion uses RAG results in an answer. */
export function minAnswerSimilarity() {
  return resolveEmbeddingProvider() === "fake" ? 0.05 : 0.48;
}

export function filterConfidentRetrieval(chunks: RetrievedChunk[]): RetrievedChunk[] {
  const top = chunks[0];
  if (!top || top.similarity < minAnswerSimilarity()) {
    return [];
  }
  return chunks;
}

export async function retrieve(
  queryEmbedding: number[],
  topK = 5,
): Promise<RetrievedChunk[]> {
  const similarity = sql<number>`1 - (${cosineDistance(chunks.embedding, queryEmbedding)})`;

  return db
    .select({
      content: chunks.content,
      documentId: chunks.documentId,
      title: documents.title,
      similarity,
    })
    .from(chunks)
    .innerJoin(documents, sql`${chunks.documentId} = ${documents.id}`)
    .where(gt(similarity, minSimilarity()))
    .orderBy(desc(similarity))
    .limit(topK);
}
