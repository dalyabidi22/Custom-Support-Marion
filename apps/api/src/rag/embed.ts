import { createHash } from "node:crypto";
import {
  EMBEDDING_DIMENSIONS,
  ollamaBaseUrl,
  ollamaEmbedModel,
  openAiEmbedModel,
  resolveEmbeddingProvider,
} from "./embed-config.js";

export { EMBEDDING_DIMENSIONS, resolveEmbeddingProvider } from "./embed-config.js";

export function fakeEmbed(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);

  for (let round = 0; round < 8; round++) {
    const hash = createHash("sha256").update(`${text}:${round}`).digest();
    for (let i = 0; i < hash.length; i++) {
      const idx = (hash[i]! + i * round) % EMBEDDING_DIMENSIONS;
      vec[idx] = (vec[idx] ?? 0) + (hash[i]! - 128) / 128;
    }
  }

  const norm = Math.sqrt(vec.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vec.map((value) => value / norm);
}

async function openAiEmbedMany(texts: string[]): Promise<number[][]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required when EMBEDDING_PROVIDER=openai");
  }

  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: openAiEmbedModel(),
      input: texts,
      dimensions: EMBEDDING_DIMENSIONS,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    if (res.status === 429) {
      throw new Error(
        "OpenAI quota exceeded. Set EMBEDDING_PROVIDER=ollama or fake in apps/api/.env, then run pnpm db:reseed.",
      );
    }
    throw new Error(`OpenAI embeddings failed (${res.status}): ${body}`);
  }

  const data = (await res.json()) as {
    data: { index: number; embedding: number[] }[];
  };

  return data.data
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
}

async function ollamaEmbedMany(texts: string[]): Promise<number[][]> {
  const res = await fetch(`${ollamaBaseUrl()}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: ollamaEmbedModel(),
      input: texts,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      `Ollama embeddings failed (${res.status}): ${body}. Is Ollama running? Try: ollama pull ${ollamaEmbedModel()}`,
    );
  }

  const data = (await res.json()) as { embeddings: number[][] };

  if (!Array.isArray(data.embeddings) || data.embeddings.length !== texts.length) {
    throw new Error("Ollama returned an unexpected embeddings payload");
  }

  return data.embeddings;
}

export async function embed(text: string): Promise<number[]> {
  const [embedding] = await embedMany([text]);
  if (!embedding) {
    throw new Error("Failed to generate embedding");
  }
  return embedding;
}

export async function embedMany(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];

  switch (resolveEmbeddingProvider()) {
    case "fake":
      return texts.map(fakeEmbed);
    case "ollama":
      return ollamaEmbedMany(texts);
    case "openai":
      return openAiEmbedMany(texts);
  }
}
