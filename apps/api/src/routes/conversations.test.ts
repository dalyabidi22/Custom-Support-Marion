import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { buildApp } from "../app.js";
import { db } from "../db/client.js";
import { documents, chunks } from "../db/schema.js";
import { indexDocumentContent } from "../rag/index-document.js";
import { conversationRoutes } from "./conversations.js";

async function createApp() {
  const app = buildApp();
  await app.register(conversationRoutes);
  await app.ready();
  return app;
}

it("GET /conversations returns a list", async () => {
  const app = await createApp();

  const res = await app.inject({
    method: "GET",
    url: "/conversations",
  });

  expect(res.statusCode).toBe(200);
  expect(Array.isArray(res.json())).toBe(true);
});

it("POST /conversations creates a conversation", async () => {
  const app = await createApp();

  const res = await app.inject({
    method: "POST",
    url: "/conversations",
    payload: {},
  });

  expect(res.statusCode).toBe(201);
  expect(res.json()).toMatchObject({
    id: expect.any(String),
    title: null,
    createdAt: expect.any(String),
  });
});

it("GET /conversations/:id returns 404 for unknown conversation", async () => {
  const app = await createApp();

  const res = await app.inject({
    method: "GET",
    url: `/conversations/${randomUUID()}`,
  });

  expect(res.statusCode).toBe(404);
  expect(res.json()).toMatchObject({ message: "Conversation not found" });
});

it("POST /conversations/:id/messages sends a message", async () => {
  const app = await createApp();

  const createRes = await app.inject({
    method: "POST",
    url: "/conversations",
    payload: {},
  });
  const { id } = createRes.json() as { id: string };

  const res = await app.inject({
    method: "POST",
    url: `/conversations/${id}/messages`,
    payload: { message: "hello" },
  });

  expect(res.statusCode).toBe(200);
  const body = res.json() as {
    conversationId: string;
    answer: string;
    sources: unknown[];
  };
  expect(body.conversationId).toBe(id);
  expect(body.answer).toContain("Marion");
  expect(body.sources).toEqual([]);

  const getRes = await app.inject({
    method: "GET",
    url: `/conversations/${id}`,
  });

  expect(getRes.statusCode).toBe(200);
  expect(getRes.json()).toMatchObject({
    id,
    title: "hello",
    messages: [
      { role: "user", content: "hello" },
      { role: "assistant", content: body.answer },
    ],
  });
});

it("POST /conversations/:id/messages retrieves indexed document chunks", async () => {
  const app = await createApp();
  const knownChunk = "Marion indexes company documents and answers questions with sources.";

  await db.delete(chunks);
  await db.delete(documents);

  const [doc] = await db.insert(documents).values({
    title: "Marion Guide",
    content: knownChunk,
  }).returning();
  if (!doc) throw new Error("Failed to insert test document");

  await indexDocumentContent(doc.id, [knownChunk]);

  const createRes = await app.inject({
    method: "POST",
    url: "/conversations",
    payload: {},
  });
  const { id } = createRes.json() as { id: string };

  const res = await app.inject({
    method: "POST",
    url: `/conversations/${id}/messages`,
    payload: { message: knownChunk },
  });

  expect(res.statusCode).toBe(200);
  const body = res.json() as {
    answer: string;
    sources: { title: string; content: string }[];
  };

  expect(body.sources.length).toBeGreaterThan(0);
  expect(body.sources.some((source) => source.title === "Marion Guide")).toBe(true);
  expect(body.answer).toContain("Marion indexes company documents");
});

it("POST /conversations/:id/messages returns 404 for unknown conversation", async () => {
  const app = await createApp();

  const res = await app.inject({
    method: "POST",
    url: `/conversations/${randomUUID()}/messages`,
    payload: { message: "hello" },
  });

  expect(res.statusCode).toBe(404);
  expect(res.json()).toMatchObject({ message: "Conversation not found" });
});

it("POST /conversations/:id/messages validates empty message", async () => {
  const app = await createApp();

  const createRes = await app.inject({
    method: "POST",
    url: "/conversations",
    payload: {},
  });
  const { id } = createRes.json() as { id: string };

  const res = await app.inject({
    method: "POST",
    url: `/conversations/${id}/messages`,
    payload: { message: "" },
  });

  expect(res.statusCode).toBe(400);
});

it("POST /conversations/:id/messages resolves follow-ups from conversation context", async () => {
  const app = await createApp();

  const createRes = await app.inject({
    method: "POST",
    url: "/conversations",
    payload: {},
  });
  const { id } = createRes.json() as { id: string };

  const firstRes = await app.inject({
    method: "POST",
    url: `/conversations/${id}/messages`,
    payload: { message: "I have not receive DEL-2024-001" },
  });

  expect(firstRes.statusCode).toBe(200);
  expect(firstRes.json().answer).toContain("DEL-2024-001");

  const followUpRes = await app.inject({
    method: "POST",
    url: `/conversations/${id}/messages`,
    payload: { message: "When I receive the hammers" },
  });

  expect(followUpRes.statusCode).toBe(200);
  const followUpBody = followUpRes.json() as { answer: string; sources: unknown[] };
  expect(followUpBody.answer).toContain("DEL-2024-002");
  expect(followUpBody.sources).toEqual([]);
});

it("POST /conversations/:id/messages resolves order delivery follow-ups", async () => {
  const app = await createApp();

  const createRes = await app.inject({
    method: "POST",
    url: "/conversations",
    payload: {},
  });
  const { id } = createRes.json() as { id: string };

  const orderRes = await app.inject({
    method: "POST",
    url: `/conversations/${id}/messages`,
    payload: { message: "Order ord-2024-004" },
  });

  expect(orderRes.statusCode).toBe(200);
  expect(orderRes.json().answer).toContain("ORD-2024-004");

  const deliveryRes = await app.inject({
    method: "POST",
    url: `/conversations/${id}/messages`,
    payload: { message: "Delivery for this order" },
  });

  expect(deliveryRes.statusCode).toBe(200);
  expect(deliveryRes.json().answer).toContain("DEL-2024-005");
  expect(deliveryRes.json().answer).not.toContain("Ordered");

  const timingRes = await app.inject({
    method: "POST",
    url: `/conversations/${id}/messages`,
    payload: { message: "When I receive ?" },
  });

  expect(timingRes.statusCode).toBe(200);
  expect(timingRes.json().answer).toContain("Follow-up");
  expect(timingRes.json().answer).toContain("DEL-2024-005");
  expect(timingRes.json().answer).not.toContain("Ordered");
});
