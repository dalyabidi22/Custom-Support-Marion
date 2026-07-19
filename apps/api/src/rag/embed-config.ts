export type EmbeddingProvider = "fake" | "ollama" | "openai";

export const EMBEDDING_DIMENSIONS = 768;

export function resolveEmbeddingProvider(): EmbeddingProvider {
  const configured = process.env.EMBEDDING_PROVIDER?.toLowerCase();

  if (configured === "fake" || configured === "ollama" || configured === "openai") {
    return configured;
  }

  return "ollama";
}

export function ollamaBaseUrl() {
  return process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434";
}

export function ollamaEmbedModel() {
  return process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text";
}

export function openAiEmbedModel() {
  return process.env.OPENAI_EMBED_MODEL ?? "text-embedding-3-small";
}
