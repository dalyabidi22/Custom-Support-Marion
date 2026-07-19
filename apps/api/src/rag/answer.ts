export type RetrievedChunk = {
  content: string;
  documentId: string;
  title: string;
  similarity: number;
};

export type AnswerContext = {
  title: string;
  content: string;
};

const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL ?? "gpt-4o-mini";

function isGreeting(message: string) {
  return /^(hi|hello|hey|bonjour|salut)\b/i.test(message.trim());
}

export function isGreetingMessage(message: string) {
  return isGreeting(message);
}

function buildGreetingAnswer() {
  return "Hello! I'm Marion, your construction logistics assistant. Ask me about orders (ORD-...), deliveries (DEL-...), missing tools, or delivery dates.";
}

function buildNoRecordsAnswer() {
  return "I couldn't find relevant logistics records for your question. Try including an order number (ORD-...), a delivery number (DEL-...), or a site name.";
}

function summarizeTopContext(context: AnswerContext[]) {
  const best = context[0];
  if (!best) return buildNoRecordsAnswer();

  const sentences = best.content
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  if (sentences.length > 0) {
    return sentences.slice(0, 2).join(" ");
  }

  return best.content.slice(0, 280).trim();
}

function buildFakeAnswer(question: string, context: AnswerContext[]) {
  if (isGreeting(question)) {
    return buildGreetingAnswer();
  }

  if (context.length === 0) {
    return buildNoRecordsAnswer();
  }

  return summarizeTopContext(context);
}

async function buildOpenAiAnswer(question: string, context: AnswerContext[]) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required when FAKE_LLM is not enabled");
  }

  if (isGreeting(question)) {
    return buildGreetingAnswer();
  }

  if (context.length === 0) {
    return buildNoRecordsAnswer();
  }

  const contextBlock = context
    .map((source, index) => `[${index + 1}] ${source.title}\n${source.content}`)
    .join("\n\n");

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "You are Marion, a construction logistics assistant. You help site teams understand orders, deliveries, missing assets, and delivery dates using only the provided context. Write a brief, natural answer in 2-4 short paragraphs. Lead with the direct answer, then supporting details. Always mention order numbers, delivery numbers, asset names/SKUs, quantities shipped vs received, and reasons for missing or damaged items when available. Do not list raw database fields or numbered source dumps. If the context is insufficient, say so clearly.",
        },
        {
          role: "user",
          content: `Context:\n${contextBlock}\n\nQuestion: ${question}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`OpenAI chat failed (${res.status}): ${body}`);
  }

  const data = (await res.json()) as {
    choices: { message: { content: string | null } }[];
  };

  return data.choices[0]?.message.content?.trim()
    ?? "Sorry, I couldn't generate an answer.";
}

export async function generateAnswer(
  question: string,
  context: AnswerContext[],
) {
  if (process.env.FAKE_LLM === "true") {
    return buildFakeAnswer(question, context);
  }

  return buildOpenAiAnswer(question, context);
}

export async function generateAnswerFromStructured(
  question: string,
  context: AnswerContext[],
  templateFallback: string,
) {
  if (process.env.FAKE_LLM === "true") {
    return templateFallback;
  }

  if (context.length === 0) {
    return templateFallback;
  }

  return buildOpenAiAnswer(question, context);
}
