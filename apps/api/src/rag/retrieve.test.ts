import { afterEach, expect, it, vi } from "vitest";
import { filterConfidentRetrieval } from "./retrieve.js";

afterEach(() => {
  vi.unstubAllEnvs();
});

it("drops retrieval when the top match is below the answer confidence bar", () => {
  vi.stubEnv("EMBEDDING_PROVIDER", "ollama");

  const filtered = filterConfidentRetrieval([
    {
      content: "Spirit level details",
      documentId: "doc-1",
      title: "Construction Asset Catalog",
      similarity: 0.32,
    },
  ]);

  expect(filtered).toEqual([]);
});

it("keeps retrieval when the top match is confident enough", () => {
  const chunk = {
    content: "Order ORD-2024-001 for Riverside Tower.",
    documentId: "doc-1",
    title: "Order ORD-2024-001 - Riverside Tower",
    similarity: 0.62,
  };

  expect(filterConfidentRetrieval([chunk])).toEqual([chunk]);
});
