import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import { resolveMessagePath, routeMessage } from "../chat/route-message.js";
import type { MessagePath } from "../chat/route-message.js";
import { client, db } from "../db/client.js";
import { orders } from "../db/schema.js";
import { seedConstructionLogistics } from "../db/seed-construction.js";
import type { ConversationMessage } from "../logistics/conversation-context.js";

type EvalCase = {
  id: string;
  message: string;
  priorMessages?: ConversationMessage[];
  expectPath: MessagePath;
  expectContains?: string[];
  expectContainsAny?: string[];
  expectExcludes?: string[];
};

const questionsPath = resolve(import.meta.dirname, "questions.json");
const cases = JSON.parse(readFileSync(questionsPath, "utf8")) as EvalCase[];

async function ensureSeeded() {
  const [order] = await db
    .select({ orderNumber: orders.orderNumber })
    .from(orders)
    .where(eq(orders.orderNumber, "ORD-2024-001"))
    .limit(1);

  if (!order) {
    console.log("Seed data not found — running construction seed...");
    await seedConstructionLogistics();
  }
}

function checkContains(answer: string, values: string[], label: string) {
  for (const value of values) {
    if (!answer.toLowerCase().includes(value.toLowerCase())) {
      return `${label} missing "${value}"`;
    }
  }
  return null;
}

function checkContainsAny(answer: string, values: string[]) {
  const matched = values.some((value) =>
    answer.toLowerCase().includes(value.toLowerCase()),
  );
  if (!matched) {
    return `answer missing any of: ${values.join(", ")}`;
  }
  return null;
}

function checkExcludes(answer: string, values: string[]) {
  for (const value of values) {
    if (answer.toLowerCase().includes(value.toLowerCase())) {
      return `answer should not contain "${value}"`;
    }
  }
  return null;
}

async function runCase(evalCase: EvalCase) {
  const priorMessages = evalCase.priorMessages ?? [];
  const path = await resolveMessagePath(evalCase.message, priorMessages);
  const { answer } = await routeMessage(evalCase.message, priorMessages);

  if (path !== evalCase.expectPath) {
    return {
      ok: false,
      detail: `expected path ${evalCase.expectPath}, got ${path}`,
    };
  }

  if (evalCase.expectContains) {
    const missing = checkContains(answer, evalCase.expectContains, "answer");
    if (missing) {
      return { ok: false, detail: missing };
    }
  }

  if (evalCase.expectContainsAny) {
    const missing = checkContainsAny(answer, evalCase.expectContainsAny);
    if (missing) {
      return { ok: false, detail: missing };
    }
  }

  if (evalCase.expectExcludes) {
    const excluded = checkExcludes(answer, evalCase.expectExcludes);
    if (excluded) {
      return { ok: false, detail: excluded };
    }
  }

  return { ok: true, detail: `path=${path}` };
}

async function main() {
  await ensureSeeded();

  let passed = 0;
  let failed = 0;

  console.log(`Running ${cases.length} Marion eval cases...\n`);

  for (const evalCase of cases) {
    try {
      const result = await runCase(evalCase);
      if (result.ok) {
        passed++;
        console.log(`  ✓ ${evalCase.id} (${result.detail})`);
      } else {
        failed++;
        console.log(`  ✗ ${evalCase.id} — ${result.detail}`);
      }
    } catch (error) {
      failed++;
      const message = error instanceof Error ? error.message : String(error);
      console.log(`  ✗ ${evalCase.id} — threw: ${message}`);
    }
  }

  console.log(`\nEval: ${passed} passed, ${failed} failed`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await client.end();
  });
