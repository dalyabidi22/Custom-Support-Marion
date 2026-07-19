import { sql } from "drizzle-orm";
import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { db } from "../db/client.js";

const HealthOk = z.object({
  status: z.literal("ok"),
  database: z.literal("ok"),
});

const HealthDegraded = z.object({
  status: z.literal("degraded"),
  database: z.literal("error"),
});

export async function healthRoutes(app: FastifyInstance) {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get("/health", {
    schema: {
      operationId: "getHealth",
      response: {
        200: HealthOk,
        503: HealthDegraded,
      },
    },
  }, async (_req, reply) => {
    try {
      await db.execute(sql`SELECT 1`);
      return { status: "ok" as const, database: "ok" as const };
    } catch {
      return reply.code(503).send({
        status: "degraded" as const,
        database: "error" as const,
      });
    }
  });
}
