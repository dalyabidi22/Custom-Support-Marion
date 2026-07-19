import { expect, it } from "vitest";
import { getFriendlyMarionError } from "./friendly-error.js";

it("maps Ollama failures to a helpful message", () => {
  const message = getFriendlyMarionError(
    new Error("Ollama embeddings failed (500): connection refused"),
  );

  expect(message).toContain("Ollama");
  expect(message).toContain("EMBEDDING_PROVIDER");
});

it("maps OpenAI failures to a helpful message", () => {
  const message = getFriendlyMarionError(
    new Error("OpenAI chat failed (429): quota exceeded"),
  );

  expect(message).toContain("OpenAI");
  expect(message).toContain("FAKE_LLM");
});

it("maps database failures to a helpful message", () => {
  const message = getFriendlyMarionError(new Error("connect ECONNREFUSED"));

  expect(message).toContain("database");
  expect(message).toContain("db:setup");
});
