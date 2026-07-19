import type { SiteContext } from "./site-context.js";
import {
  formatBulletList,
  formatSection,
  formatStatus,
} from "./format-message.js";

function isNextDeliveryQuestion(message: string) {
  return /\b(next|upcoming|when|date)\b/i.test(message)
    && /\b(deliver(y|ies|ed)?)\b/i.test(message);
}

export function buildSiteAnswer(question: string, context: SiteContext): string {
  const { siteName, orders } = context;

  const intro = formatSection(
    siteName,
    formatBulletList(
      orders.map((order) =>
        `${order.order.orderNumber} (${formatStatus(order.order.status)})`,
      ),
    ),
  );

  if (!isNextDeliveryQuestion(question)) {
    return intro;
  }

  const upcoming = orders
    .flatMap((order) =>
      order.deliveryDetails.map(({ delivery }) => ({
        orderNumber: order.order.orderNumber,
        delivery,
      })),
    )
    .filter(({ delivery }) =>
      delivery.status === "scheduled"
      || delivery.status === "in_transit",
    )
    .sort((a, b) => a.delivery.scheduledDate.localeCompare(b.delivery.scheduledDate));

  if (upcoming.length === 0) {
    return `${intro}\n\nNo upcoming deliveries are scheduled for ${siteName}.`;
  }

  const next = upcoming[0]!;
  return [
    intro,
    formatSection(
      "Next delivery",
      formatBulletList([
        `${next.delivery.deliveryNumber} for ${next.orderNumber} on ${next.delivery.scheduledDate} (${formatStatus(next.delivery.status)}, ${next.delivery.carrier})`,
      ]),
    ),
  ].join("\n\n");
}
