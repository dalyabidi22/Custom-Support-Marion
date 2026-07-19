import { expect, it } from "vitest";
import { generateAnswer } from "./answer.js";

it("responds to greetings", async () => {
  const answer = await generateAnswer("hello marion", []);

  expect(answer).toContain("Hello!");
  expect(answer).toContain("Marion");
});

it("builds a concise fake answer from the best retrieved chunk", async () => {
  const answer = await generateAnswer("What is Marion?", [
    { title: "Marion docs", content: "Marion is a document assistant. It uses pgvector for search." },
    { title: "Architecture", content: "It uses pgvector for search." },
  ]);

  expect(answer).toContain("Marion is a document assistant.");
  expect(answer).not.toContain("[1]");
  expect(answer).not.toContain("logistics record(s)");
});

it("handles empty context", async () => {
  const answer = await generateAnswer("Where is order ORD-9999?", []);

  expect(answer).toContain("couldn't find relevant logistics records");
});
