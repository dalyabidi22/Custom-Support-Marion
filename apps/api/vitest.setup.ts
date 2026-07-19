import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(import.meta.dirname, ".env.test") });
config({ path: resolve(import.meta.dirname, ".env") });

process.env.FAKE_LLM ??= "true";
process.env.EMBEDDING_PROVIDER ??= "fake";
process.env.DATABASE_URL ??=
  "postgres://app:app@localhost:5432/custom_support_marion";
