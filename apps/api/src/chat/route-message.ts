import type { ConversationMessage } from "../logistics/conversation-context.js";
import { isGeneralSchedulingQuestion } from "../logistics/parse-entities.js";
import {
  resolveStructuredLookup,
  tryBuildStructuredAnswer,
} from "../logistics/structured-lookup.js";
import { embed } from "../rag/embed.js";
import { generateAnswer, isGreetingMessage } from "../rag/answer.js";
import { filterConfidentRetrieval, retrieve, type RetrievedChunk } from "../rag/retrieve.js";

function isLogisticsChunk(content: string) {
  return /\bORD-\d{4}-\d{3}\b/.test(content) || /\bDEL-\d{4}-\d{3}\b/.test(content);
}

function filterRetrievalForQuestion(message: string, chunks: RetrievedChunk[]) {
  if (!isGeneralSchedulingQuestion(message)) return chunks;

  const policyChunks = chunks.filter((chunk) => !isLogisticsChunk(chunk.content));
  return policyChunks.length > 0 ? policyChunks : chunks;
}

export type MessagePath = "greeting" | "sql" | "rag";

export type MessageSource = {
  documentId: string;
  title: string;
  content: string;
};

export type RouteMessageResult = {
  answer: string;
  sources: MessageSource[];
  path: MessagePath;
};

export async function resolveMessagePath(
  message: string,
  priorMessages: ConversationMessage[] = [],
): Promise<MessagePath> {
  if (isGreetingMessage(message)) {
    return "greeting";
  }

  const lookup = await resolveStructuredLookup(message, priorMessages);
  if (lookup) {
    return "sql";
  }

  return "rag";
}

export async function routeMessage(
  message: string,
  priorMessages: ConversationMessage[] = [],
): Promise<RouteMessageResult> {
  const path = await resolveMessagePath(message, priorMessages);

  if (path === "sql") {
    const answer = await tryBuildStructuredAnswer(message, priorMessages);
    if (!answer) {
      throw new Error("Structured lookup matched but no answer was produced.");
    }

    return { answer, sources: [], path: "sql" };
  }

  if (path === "greeting") {
    return {
      answer: await generateAnswer(message, []),
      sources: [],
      path: "greeting",
    };
  }

  const queryEmbedding = await embed(message);
  const retrieved = filterRetrievalForQuestion(
    message,
    filterConfidentRetrieval(await retrieve(queryEmbedding)),
  );
  const answerContext = retrieved.map((chunk) => ({
    title: chunk.title,
    content: chunk.content,
  }));
  const answer = await generateAnswer(message, answerContext);

  return {
    answer,
    sources: retrieved.map((chunk) => ({
      documentId: chunk.documentId,
      title: chunk.title,
      content: chunk.content,
    })),
    path: "rag",
  };
}
