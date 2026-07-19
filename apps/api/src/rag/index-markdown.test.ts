import { expect, it } from "vitest";
import { chunkMarkdown } from "./index-markdown.js";

const sample = `# Title

## Section A
First paragraph.

## Section B
Second paragraph with more detail about returns within 90 days.
`;

it("splits markdown into section chunks", () => {
  const chunks = chunkMarkdown(sample);
  expect(chunks.length).toBeGreaterThanOrEqual(2);
  expect(chunks[0]).toContain("Section A");
  expect(chunks.some((c) => c.includes("90 days"))).toBe(true);
});
