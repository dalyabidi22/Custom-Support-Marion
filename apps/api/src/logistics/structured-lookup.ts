import type { AnswerContext } from "../rag/answer.js";
import { generateAnswerFromStructured } from "../rag/answer.js";
import {
  isFollowUpQuestion,
  resolveConversationFocus,
  type ConversationMessage,
} from "./conversation-context.js";
import { loadDeliveryContext } from "./delivery-context.js";
import { buildDeliveryAnswer } from "./delivery-answer.js";
import {
  formatDeliveryContextForLlm,
  formatOrderContextForLlm,
  formatSiteContextForLlm,
} from "./format-context.js";
import { loadOrderContext } from "./order-context.js";
import { buildOrderAnswer } from "./order-answer.js";
import {
  parseDeliveryNumber,
  parseOrderNumber,
} from "./parse-entities.js";
import { buildSiteAnswer } from "./site-answer.js";
import { findSiteNameInMessage, loadSiteContext } from "./site-context.js";

export type StructuredLookup = {
  context: AnswerContext[];
  templateAnswer: string;
};

async function resolveFromMessage(message: string): Promise<StructuredLookup | null> {
  const orderNumber = parseOrderNumber(message);
  if (orderNumber) {
    const orderContext = await loadOrderContext(orderNumber);
    if (!orderContext) return null;

    return {
      context: formatOrderContextForLlm(orderContext),
      templateAnswer: buildOrderAnswer(message, orderContext),
    };
  }

  const deliveryNumber = parseDeliveryNumber(message);
  if (deliveryNumber) {
    const deliveryContext = await loadDeliveryContext(deliveryNumber);
    if (!deliveryContext) return null;

    return {
      context: formatDeliveryContextForLlm(deliveryContext),
      templateAnswer: buildDeliveryAnswer(message, deliveryContext),
    };
  }

  const siteName = await findSiteNameInMessage(message);
  if (siteName) {
    const siteContext = await loadSiteContext(siteName);
    if (!siteContext) return null;

    return {
      context: formatSiteContextForLlm(siteContext),
      templateAnswer: buildSiteAnswer(message, siteContext),
    };
  }

  return null;
}

async function resolveFromConversationFocus(
  message: string,
  recentMessages: ConversationMessage[],
): Promise<StructuredLookup | null> {
  const focus = await resolveConversationFocus(recentMessages);
  if (!focus || !isFollowUpQuestion(message)) return null;

  let orderNumber = focus.orderNumber;
  if (!orderNumber && focus.deliveryNumber) {
    const deliveryContext = await loadDeliveryContext(focus.deliveryNumber);
    orderNumber = deliveryContext?.order.orderNumber;
  }

  if (orderNumber) {
    const orderContext = await loadOrderContext(orderNumber);
    if (!orderContext) return null;

    return {
      context: formatOrderContextForLlm(orderContext),
      templateAnswer: buildOrderAnswer(message, orderContext, { compact: true }),
    };
  }

  if (focus.deliveryNumber) {
    const deliveryContext = await loadDeliveryContext(focus.deliveryNumber);
    if (!deliveryContext) return null;

    return {
      context: formatDeliveryContextForLlm(deliveryContext),
      templateAnswer: buildDeliveryAnswer(message, deliveryContext),
    };
  }

  if (focus.siteName) {
    const siteContext = await loadSiteContext(focus.siteName);
    if (!siteContext) return null;

    return {
      context: formatSiteContextForLlm(siteContext),
      templateAnswer: buildSiteAnswer(message, siteContext),
    };
  }

  return null;
}

export async function resolveStructuredLookup(
  message: string,
  recentMessages: ConversationMessage[] = [],
): Promise<StructuredLookup | null> {
  const direct = await resolveFromMessage(message);
  if (direct) return direct;

  return resolveFromConversationFocus(message, recentMessages);
}

export async function tryBuildStructuredAnswer(
  message: string,
  recentMessages: ConversationMessage[] = [],
): Promise<string | null> {
  const lookup = await resolveStructuredLookup(message, recentMessages);
  if (!lookup) return null;

  return generateAnswerFromStructured(message, lookup.context, lookup.templateAnswer);
}
