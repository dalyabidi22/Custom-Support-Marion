import { findSiteNameInMessage } from "./site-context.js";
import {
  parseDeliveryNumber,
  parseOrderNumber,
  isGeneralSchedulingQuestion,
} from "./parse-entities.js";

export type ConversationMessage = {
  role: string;
  content: string;
};

export type ConversationFocus = {
  orderNumber?: string;
  deliveryNumber?: string;
  siteName?: string;
};

function extractIdsFromText(text: string): Pick<ConversationFocus, "orderNumber" | "deliveryNumber"> {
  const result: Pick<ConversationFocus, "orderNumber" | "deliveryNumber"> = {};
  const orderNumber = parseOrderNumber(text);
  const deliveryNumber = parseDeliveryNumber(text);
  if (orderNumber) result.orderNumber = orderNumber;
  if (deliveryNumber) result.deliveryNumber = deliveryNumber;
  return result;
}

export async function resolveConversationFocus(
  recentMessages: ConversationMessage[],
): Promise<ConversationFocus | null> {
  let orderNumber: string | undefined;
  let deliveryNumber: string | undefined;
  let siteName: string | undefined;

  for (const message of [...recentMessages].reverse()) {
    if (message.role !== "user") continue;

    const ids = extractIdsFromText(message.content);
    if (ids.deliveryNumber && !deliveryNumber) deliveryNumber = ids.deliveryNumber;
    if (ids.orderNumber && !orderNumber) orderNumber = ids.orderNumber;
    if (deliveryNumber && orderNumber) break;
  }

  if (!siteName) {
    for (const message of [...recentMessages].reverse()) {
      if (message.role !== "user") continue;

      const site = await findSiteNameInMessage(message.content);
      if (site) {
        siteName = site;
        break;
      }
    }
  }

  if (!orderNumber && !deliveryNumber && !siteName) return null;

  const focus: ConversationFocus = {};
  if (orderNumber) focus.orderNumber = orderNumber;
  if (deliveryNumber) focus.deliveryNumber = deliveryNumber;
  if (siteName) focus.siteName = siteName;
  return focus;
}

export function isFollowUpQuestion(message: string) {
  const trimmed = message.trim();
  if (trimmed.length === 0) return false;

  if (isGeneralSchedulingQuestion(message)) return false;

  if (parseOrderNumber(message) || parseDeliveryNumber(message)) {
    return false;
  }

  return (
    /\b(when|what time|how long|will i|do i get|arrive|arriving|coming|expected|eta)\b/i.test(message)
    || /\b(receive|receiving|get|getting)\b/i.test(message)
    || /\b(the|those|these|that)\s+\w+/i.test(message)
    || /\b(this|that)\s+order\b/i.test(message)
    || /\b(hammer|hammers|drill|helmet|tool|tools|item|items|shipment|delivery|deliveries)\b/i.test(message)
    || /\b(missing|not received|didn't|did not|still waiting)\b/i.test(message)
  );
}
