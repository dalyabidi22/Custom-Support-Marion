import "dotenv/config";
import cors from "@fastify/cors";
import { buildApp } from "./app.js";
import { conversationRoutes } from "./routes/conversations.js";
import { healthRoutes } from "./routes/health.js";

const app = buildApp();
await app.register(cors, { origin: true });
await app.register(healthRoutes);
await app.register(conversationRoutes);

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: "0.0.0.0" });
