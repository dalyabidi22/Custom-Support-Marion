import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { getFriendlyMarionError } from "../chat/friendly-error.js";
import { routeMessage } from "../chat/route-message.js";
import { db } from "../db/client.js";
import { conversations, messages } from "../db/schema.js";

const Conversation = z.object({
  id: z.string().uuid(),
  title: z.string().nullable(),
  createdAt: z.string().nullable(),
});

const Source = z.object({
  documentId: z.string().uuid(),
  title: z.string(),
  content: z.string(),
});

const Message = z.object({
  id: z.string().uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  sources: z.array(Source).optional(),
  createdAt: z.string().nullable(),
});

const ConversationWithMessages = Conversation.extend({
  messages: z.array(Message),
});

const NotFound = z.object({ message: z.string() });

export async function conversationRoutes(app: FastifyInstance) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get("/conversations", {
    schema: {
      operationId: "listConversations",
      response: { 200: z.array(Conversation) },
    },
  }, async () => {
    const rows = await db
      .select({
        id: conversations.id,
        title: conversations.title,
        createdAt: conversations.createdAt,
      })
      .from(conversations)
      .orderBy(desc(conversations.createdAt));

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      createdAt: row.createdAt?.toISOString() ?? null,
    }));
  });

  routes.post("/conversations", {
    schema: {
      operationId: "createConversation",
      body: z.object({ title: z.string().optional() }).optional(),
      response: { 201: Conversation, 500: NotFound },
    },
  }, async (req, reply) => {
    const [row] = await db
      .insert(conversations)
      .values({ title: req.body?.title ?? null })
      .returning({
        id: conversations.id,
        title: conversations.title,
        createdAt: conversations.createdAt,
      });

    if (!row) {
      return reply.code(500).send({ message: "Failed to create conversation" });
    }

    reply.code(201);
    return {
      id: row.id,
      title: row.title,
      createdAt: row.createdAt?.toISOString() ?? null,
    };
  });

  routes.get("/conversations/:id", {
    schema: {
      operationId: "getConversation",
      params: z.object({ id: z.string().uuid() }),
      response: { 200: ConversationWithMessages, 404: NotFound },
    },
  }, async (req, reply) => {
    const { id } = req.params;

    const [conversation] = await db
      .select({
        id: conversations.id,
        title: conversations.title,
        createdAt: conversations.createdAt,
      })
      .from(conversations)
      .where(eq(conversations.id, id));

    if (!conversation) {
      return reply.code(404).send({ message: "Conversation not found" });
    }

    const rows = await db
      .select({
        id: messages.id,
        role: messages.role,
        content: messages.content,
        sources: messages.sources,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(messages.createdAt);

    return {
      id: conversation.id,
      title: conversation.title,
      createdAt: conversation.createdAt?.toISOString() ?? null,
      messages: rows.map((row) => ({
        id: row.id,
        role: row.role,
        content: row.content,
        sources: row.sources ?? undefined,
        createdAt: row.createdAt?.toISOString() ?? null,
      })),
    };
  });

  routes.post("/conversations/:id/messages", {
    schema: {
      operationId: "sendMessage",
      params: z.object({ id: z.string().uuid() }),
      body: z.object({ message: z.string().min(1) }),
      response: {
        200: z.object({
          conversationId: z.string().uuid(),
          answer: z.string(),
          sources: z.array(Source),
        }),
        404: NotFound,
      },
    },
  }, async (req, reply) => {
    const { id } = req.params;
    const { message } = req.body;

    const [conversation] = await db
      .select({ id: conversations.id, title: conversations.title })
      .from(conversations)
      .where(eq(conversations.id, id));

    if (!conversation) {
      return reply.code(404).send({ message: "Conversation not found" });
    }

    const priorMessages = await db
      .select({
        role: messages.role,
        content: messages.content,
      })
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(messages.createdAt);

    await db.insert(messages).values({
      conversationId: id,
      role: "user",
      content: message,
    });

    if (!conversation.title) {
      await db
        .update(conversations)
        .set({ title: message.slice(0, 80) })
        .where(eq(conversations.id, id));
    }

    let answer: string;
    let sources: { documentId: string; title: string; content: string }[] = [];

    try {
      const result = await routeMessage(message, priorMessages);
      answer = result.answer;
      sources = result.sources;
    } catch (error) {
      req.log.error({ err: error }, "message routing failed");
      answer = getFriendlyMarionError(error);
    }

    await db.insert(messages).values({
      conversationId: id,
      role: "assistant",
      content: answer,
      sources: sources.length > 0 ? sources : null,
    });

    return { conversationId: id, answer, sources };
  });
}
