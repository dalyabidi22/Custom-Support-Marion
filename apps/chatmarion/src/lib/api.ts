import { createApiClient } from "@repo/api-client";

export const client = createApiClient(
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000"
);