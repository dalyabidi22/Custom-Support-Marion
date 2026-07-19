export function getFriendlyMarionError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (
    lower.includes("ollama")
    || lower.includes("11434")
    || lower.includes("embedding")
  ) {
    return "I'm having trouble with embeddings right now. Make sure Ollama is running (`ollama serve`) or set EMBEDDING_PROVIDER=fake in apps/api/.env.";
  }

  if (
    lower.includes("openai")
    || lower.includes("429")
    || lower.includes("quota")
  ) {
    return "I'm having trouble reaching OpenAI. Check your API key and quota, or set FAKE_LLM=true for local development.";
  }

  if (
    lower.includes("econnrefused")
    || lower.includes("connect")
    || lower.includes("postgres")
    || lower.includes("database")
  ) {
    return "I can't reach the database right now. Make sure Docker is running, then try `pnpm db:setup`.";
  }

  return "Something went wrong on my side. Please try again in a moment.";
}
