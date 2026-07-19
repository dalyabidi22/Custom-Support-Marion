import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createApiClient } from "./index.js";

const spec = JSON.parse(
  readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), "../openapi.json"),
    "utf8",
  ),
) as { paths: Record<string, unknown> };

describe("openapi contract", () => {
  it("documents conversation endpoints", () => {
    expect(spec.paths).toHaveProperty("/conversations");
    expect(spec.paths).toHaveProperty("/conversations/{id}");
    expect(spec.paths).toHaveProperty("/conversations/{id}/messages");
  });
});

describe("createApiClient", () => {
  it("creates a typed client", () => {
    const client = createApiClient("http://localhost:3000");
    expect(client).toBeDefined();
    expect(typeof client.GET).toBe("function");
    expect(typeof client.POST).toBe("function");
  });
});
