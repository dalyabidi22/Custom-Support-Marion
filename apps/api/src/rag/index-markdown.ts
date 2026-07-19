import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { indexDocumentContent } from "./index-document.js";
import { db } from "../db/client.js";
import { documents } from "../db/schema.js";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ragSourcesDir = path.resolve(apiRoot, "../../data/rag-sources");

export function chunkMarkdown(content: string): string[] {
  const normalized = content.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  let title = "";
  let body = normalized;

  if (lines[0]?.startsWith("# ")) {
    title = lines[0].replace(/^#\s+/, "").trim();
    body = lines.slice(1).join("\n").trim();
  }

  const sections = body.split(/\n(?=## )/);
  const chunks: string[] = [];

  for (const section of sections) {
    const trimmed = section.trim();
    if (!trimmed) continue;

    const withTitle = title ? `${title}\n\n${trimmed}` : trimmed;

    if (withTitle.length <= 900) {
      chunks.push(withTitle);
      continue;
    }

    const [heading = "", ...bodyParts] = trimmed.split("\n");
    const paragraphs = bodyParts.join("\n").split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
    const prefix = title ? `${title}\n\n${heading}` : heading;

    let buffer: string = prefix;
    for (const paragraph of paragraphs) {
      const candidate = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
      if (candidate.length > 900 && buffer !== prefix) {
        chunks.push(buffer.trim());
        buffer = `${prefix}\n\n${paragraph}`;
      } else {
        buffer = candidate;
      }
    }

    if (buffer.trim()) chunks.push(buffer.trim());
  }

  return chunks;
}

export async function listRagSourceFiles() {
  const entries = await readdir(ragSourcesDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".faq.md"))
    .map((entry) => path.join(ragSourcesDir, entry.name))
    .sort();
}

function titleFromMarkdown(filename: string, content: string) {
  const firstLine = content.split("\n").find((line) => line.startsWith("# "));
  if (firstLine) return firstLine.replace(/^#\s+/, "").trim();
  return filename.replace(/\.faq\.md$/, "");
}

export async function indexRagSourceFile(filePath: string) {
  const content = await readFile(filePath, "utf8");
  const chunks = chunkMarkdown(content);
  if (chunks.length === 0) return null;

  const title = titleFromMarkdown(path.basename(filePath), content);

  const [doc] = await db.insert(documents).values({
    title,
    content: chunks.join("\n\n"),
  }).returning();

  if (!doc) throw new Error(`Failed to create document for ${filePath}`);

  await indexDocumentContent(doc.id, chunks);
  return { documentId: doc.id, title, chunkCount: chunks.length };
}

export async function indexAllRagSources() {
  const files = await listRagSourceFiles();
  const results = [];

  for (const file of files) {
    const result = await indexRagSourceFile(file);
    if (result) results.push(result);
  }

  return results;
}

export { ragSourcesDir };
