import "dotenv/config";
import { writeFileSync } from "node:fs";
import { buildApp } from "../src/app.js";
import { conversationRoutes } from "../src/routes/conversations.js";

const app = buildApp();
await app.register(conversationRoutes);
await app.ready();

writeFileSync(
  new URL("../../../packages/api-client/openapi.json", import.meta.url),
  JSON.stringify(app.swagger(), null, 2),
);

console.log("OpenAPI spec written to packages/api-client/openapi.json");
