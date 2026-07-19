import { expect, it } from "vitest";
import { EMBEDDING_DIMENSIONS, fakeEmbed } from "./embed.js";

it("returns identical vectors for identical text", () => {
  const first = fakeEmbed("Marion helps with documents");
  const second = fakeEmbed("Marion helps with documents");

  expect(first).toEqual(second);
});

it("returns normalized vectors", () => {
  const vector = fakeEmbed("test");
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));

  expect(vector).toHaveLength(EMBEDDING_DIMENSIONS);
  expect(norm).toBeCloseTo(1, 5);
});
