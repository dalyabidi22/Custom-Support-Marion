import { afterEach, expect, it, vi } from "vitest";
import { embedMany } from "./embed.js";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.EMBEDDING_PROVIDER;
});

it("calls Ollama /api/embed when EMBEDDING_PROVIDER=ollama", async () => {
  process.env.EMBEDDING_PROVIDER = "ollama";
  process.env.OLLAMA_BASE_URL = "http://127.0.0.1:11434";
  process.env.OLLAMA_EMBED_MODEL = "nomic-embed-text";

  const fetchMock = vi.fn(async () =>
    Response.json({
      embeddings: [
        Array.from({ length: 768 }, (_, index) => index / 768),
      ],
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  const [embedding] = await embedMany(["hello marion"]);

  expect(fetchMock).toHaveBeenCalledWith(
    "http://127.0.0.1:11434/api/embed",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        model: "nomic-embed-text",
        input: ["hello marion"],
      }),
    }),
  );
  expect(embedding).toHaveLength(768);
});
