import type { DeliveryContext } from "./delivery-context.js";
import {
  formatBulletList,
  formatDeliveryHeader,
  formatSection,
  formatStatus,
} from "./format-message.js";
import { mentionsMissingItems } from "./parse-entities.js";

export function buildDeliveryAnswer(question: string, context: DeliveryContext): string {
  const { delivery, order, items } = context;

  const header = [
    formatDeliveryHeader(delivery.deliveryNumber),
    `${order.orderNumber} · ${order.siteName}`,
    `Status: ${formatStatus(delivery.status)}`,
    `Carrier: ${delivery.carrier}`,
    `Scheduled: ${delivery.scheduledDate}`,
    delivery.deliveredAt ? `Delivered: ${delivery.deliveredAt.toISOString().slice(0, 10)}` : "",
  ].filter(Boolean).join("\n");

  const itemLines = formatBulletList(
    items.map((item) =>
      `${item.quantityReceived}/${item.quantityShipped}× ${item.name} (${item.status})`,
    ),
  );
  const itemsBlock = formatSection("Items", itemLines);

  const issues = items.filter(
    (item) =>
      item.status === "missing"
      || item.status === "damaged"
      || item.quantityReceived < item.quantityShipped,
  );

  if (issues.length === 0 || !mentionsMissingItems(question)) {
    return `${header}\n\n${itemsBlock}`;
  }

  const explanations = formatBulletList(issues.map((item) => {
    if (item.status === "missing" && item.quantityReceived === 0) {
      return `${item.quantityShipped}× ${item.name} not received.${item.issueReason ? ` ${item.issueReason}` : ""}`;
    }
    return `${item.name}: received ${item.quantityReceived} of ${item.quantityShipped}.${item.issueReason ? ` ${item.issueReason}` : ""}`;
  }));

  return `${header}\n\n${itemsBlock}\n\n${formatSection("Issues", explanations)}`;
}
