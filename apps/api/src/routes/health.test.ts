import { expect, it } from "vitest";
import { buildApp } from "../app.js";
import { healthRoutes } from "./health.js";

async function createApp() {
  const app = buildApp();
  await app.register(healthRoutes);
  await app.ready();
  return app;
}

it("GET /health returns ok when database is reachable", async () => {
  const app = await createApp();

  const res = await app.inject({
    method: "GET",
    url: "/health",
  });

  expect(res.statusCode).toBe(200);
  expect(res.json()).toEqual({
    status: "ok",
    database: "ok",
  });
});
