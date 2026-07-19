import { client, db } from "./client.js";
import { conversations, messages } from "./schema.js";

async function clearChatHistory() {
  const deletedMessages = await db.delete(messages).returning({ id: messages.id });
  const deletedConversations = await db.delete(conversations).returning({ id: conversations.id });

  console.log(`Deleted ${deletedMessages.length} message(s) and ${deletedConversations.length} conversation(s).`);
}

clearChatHistory()
  .catch((err) => {
    const refused = err instanceof Error
      && "cause" in err
      && err.cause instanceof AggregateError
      && err.cause.errors.some((e) =>
        e instanceof Error && "code" in e && e.code === "ECONNREFUSED",
      );

    if (refused) {
      console.error("Could not connect to Postgres (ECONNREFUSED).");
      console.error("Start the database first: pnpm db:up");
      console.error("Or from the repo root: pnpm db:clear-chat");
    } else {
      console.error(err);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await client.end();
  });
