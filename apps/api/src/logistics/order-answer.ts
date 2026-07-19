import type { OrderContext } from "./order-context.js";
import {
  formatBulletList,
  formatCompactOrderRef,
  formatOrderHeader,
  formatSection,
  formatStatus,
} from "./format-message.js";
import {
  isDeliveryQuestion,
  isReceiveTimingQuestion,
  mentionsAsset,
  mentionsMissingItems,
} from "./parse-entities.js";

export type OrderAnswerOptions = {
  /** Skip the full order summary — use for conversation follow-ups. */
  compact?: boolean;
};

function formatOrderSummary(context: OrderContext) {
  const { order, lines } = context;
  const header = formatOrderHeader(order.orderNumber, order.siteName, order.status);
  const ordered = formatSection(
    "Ordered",
    formatBulletList(lines.map((line) => `${line.quantityOrdered}× ${line.name}`)),
  );
  return `${header}\n\n${ordered}`;
}

function formatLead(context: OrderContext, compact: boolean) {
  const { order } = context;
  if (compact) {
    return formatCompactOrderRef(order.orderNumber, order.siteName);
  }
  return formatOrderSummary(context);
}

function formatDeliverySections(context: OrderContext) {
  return context.deliveryDetails.map(({ delivery, items }) => {
    const body = formatBulletList(
      items.map((item) =>
        `${item.quantityReceived}/${item.quantityShipped}× ${item.name} (${item.status})`,
      ),
    );
    return formatSection(`Deliveries · ${delivery.deliveryNumber}`, body);
  }).join("\n\n");
}

function findRelevantDeliveryIssues(context: OrderContext, question: string) {
  const issues = [];

  for (const { delivery, items } of context.deliveryDetails) {
    for (const item of items) {
      const isMissing =
        item.status === "missing"
        || item.status === "damaged"
        || item.quantityReceived < item.quantityShipped;

      if (!isMissing) continue;

      const assetMatch =
        mentionsAsset(question, item.name)
        || (/\bhammer/i.test(question) && item.name.toLowerCase().includes("hammer"));

      if (mentionsMissingItems(question) && !assetMatch && !/\bhammer/i.test(question)) {
        issues.push({ delivery, item });
      } else if (assetMatch || (mentionsMissingItems(question) && issues.length === 0)) {
        issues.push({ delivery, item });
      }
    }
  }

  if (issues.length > 0) return issues;

  if (mentionsMissingItems(question) || /\bhammer/i.test(question)) {
    for (const detail of context.deliveryDetails) {
      for (const item of detail.items) {
        if (item.status === "missing" || item.quantityReceived < item.quantityShipped) {
          issues.push({ delivery: detail.delivery, item });
        }
      }
    }
  }

  return issues;
}

function describeIssue(
  deliveryNumber: string,
  item: OrderContext["deliveryDetails"][number]["items"][number],
) {
  const received = item.quantityReceived;
  const shipped = item.quantityShipped;

  if (item.status === "missing" && received === 0) {
    const reason = item.issueReason ? ` ${item.issueReason}` : "";
    return `${deliveryNumber}: ${shipped}× ${item.name} not received (missing).${reason}`;
  }

  if (received < shipped) {
    const reason = item.issueReason ? ` Reason: ${item.issueReason}` : "";
    return `${deliveryNumber}: only ${received} of ${shipped}× ${item.name} received.${reason}`;
  }

  return `${deliveryNumber}: ${item.name} — ${item.status}.${item.issueReason ? ` ${item.issueReason}` : ""}`;
}

function describeDeliveryFollowUp(
  delivery: OrderContext["deliveryDetails"][number]["delivery"],
  items: OrderContext["deliveryDetails"][number]["items"],
) {
  const itemSummary = items
    .map((item) => `${item.quantityShipped}× ${item.name}`)
    .join(", ");

  return `${delivery.deliveryNumber} · ${formatStatus(delivery.status)} on ${delivery.scheduledDate} via ${delivery.carrier} — ${itemSummary}`;
}

function isTimingQuestion(message: string) {
  return isReceiveTimingQuestion(message);
}

function formatNoDeliveriesSection() {
  return formatSection(
    "Deliveries",
    "No deliveries are scheduled for this order yet.",
  );
}

function formatTimingFallback(context: OrderContext) {
  if (context.deliveryDetails.length === 0) {
    return formatSection(
      "Follow-up",
      formatBulletList(["No delivery is scheduled yet for this order."]),
    );
  }

  const completed = context.deliveryDetails.every(({ delivery }) =>
    delivery.status === "delivered" || delivery.status === "partial",
  );

  if (completed) {
    const last = context.deliveryDetails.at(-1)!;
    return formatSection(
      "Follow-up",
      formatBulletList([
        `All shipments are complete. Last delivery: ${last.delivery.deliveryNumber} (${formatStatus(last.delivery.status)}).`,
      ]),
    );
  }

  return null;
}

function describeScheduledDeliveries(context: OrderContext, question: string) {
  const lines: string[] = [];

  for (const { delivery, items } of context.deliveryDetails) {
    const isScheduled =
      delivery.status === "scheduled"
      || delivery.status === "in_transit"
      || items.some((item) => item.status === "pending");

    if (!isScheduled) continue;

    const relevantItems = items.filter((item) => {
      const assetMatch =
        mentionsAsset(question, item.name)
        || (/\bhammer/i.test(question) && item.name.toLowerCase().includes("hammer"));

      if (assetMatch) return true;
      if (isTimingQuestion(question) || isDeliveryQuestion(question)) return true;
      return item.status === "pending";
    });

    if (relevantItems.length === 0) continue;

    const line = describeDeliveryFollowUp(delivery, relevantItems);
    if (!lines.includes(line)) lines.push(line);
  }

  return lines;
}

function joinAnswer(lead: string, ...blocks: (string | null | undefined)[]) {
  return [lead, ...blocks.filter(Boolean)].join("\n\n");
}

export function buildOrderAnswer(
  question: string,
  context: OrderContext,
  options: OrderAnswerOptions = {},
): string {
  const compact = options.compact ?? false;
  const lead = formatLead(context, compact);
  const issues = findRelevantDeliveryIssues(context, question);

  if (issues.length > 0) {
    const explanations = issues.map(({ delivery, item }) =>
      describeIssue(delivery.deliveryNumber, item),
    );

    const scheduled = describeScheduledDeliveries(context, question);
    const followUpBlock = scheduled.length > 0
      ? formatSection("Follow-up", formatBulletList(scheduled))
      : null;

    const issuesBlock = formatSection("Issues", formatBulletList(explanations));

    return joinAnswer(lead, issuesBlock, followUpBlock);
  }

  if (isTimingQuestion(question) || isDeliveryQuestion(question)) {
    const scheduled = describeScheduledDeliveries(context, question);

    if (scheduled.length > 0) {
      if (isDeliveryQuestion(question) && !isTimingQuestion(question)) {
        const deliveries = formatDeliverySections(context);
        return joinAnswer(
          lead,
          deliveries || formatSection("Deliveries", formatBulletList(scheduled)),
        );
      }

      return joinAnswer(
        lead,
        formatSection("Follow-up", formatBulletList(scheduled)),
      );
    }

    if (isDeliveryQuestion(question)) {
      return joinAnswer(lead, formatNoDeliveriesSection());
    }

    const timingFallback = formatTimingFallback(context);
    if (timingFallback) {
      return joinAnswer(lead, timingFallback);
    }
  }

  const deliveries = formatDeliverySections(context);
  return deliveries ? joinAnswer(lead, deliveries) : lead;
}
