import type { AnswerContext } from "../rag/answer.js";
import type { DeliveryContext } from "./delivery-context.js";
import type { OrderContext } from "./order-context.js";
import type { SiteContext } from "./site-context.js";

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

export function formatOrderContextForLlm(context: OrderContext): AnswerContext[] {
  const { order, lines, deliveryDetails } = context;
  const blocks: AnswerContext[] = [];

  const orderedItems = lines
    .map((line) => `${line.quantityOrdered}x ${line.name} (${line.sku})`)
    .join(", ");

  blocks.push({
    title: `Order ${order.orderNumber}`,
    content: [
      `Order ${order.orderNumber} for site ${order.siteName}.`,
      `Status: ${formatStatus(order.status)}.`,
      `Ordered at: ${order.orderedAt?.toISOString() ?? "unknown"}.`,
      order.notes ? `Notes: ${order.notes}` : "",
      `Ordered items: ${orderedItems}.`,
    ].filter(Boolean).join("\n"),
  });

  for (const { delivery, items } of deliveryDetails) {
    for (const item of items) {
      blocks.push({
        title: `${delivery.deliveryNumber} — ${item.name}`,
        content: [
          `Delivery ${delivery.deliveryNumber} for order ${order.orderNumber} (${order.siteName}).`,
          `Delivery status: ${formatStatus(delivery.status)}.`,
          `Carrier: ${delivery.carrier}.`,
          `Scheduled: ${delivery.scheduledDate}.`,
          delivery.deliveredAt ? `Delivered at: ${delivery.deliveredAt.toISOString()}.` : "",
          delivery.notes ? `Delivery notes: ${delivery.notes}` : "",
          `Item ${item.name} (${item.sku}): shipped ${item.quantityShipped}, received ${item.quantityReceived}, line status ${item.status}.`,
          item.issueReason ? `Issue: ${item.issueReason}` : "",
        ].filter(Boolean).join("\n"),
      });
    }
  }

  return blocks;
}

export function formatDeliveryContextForLlm(context: DeliveryContext): AnswerContext[] {
  const { delivery, order, items } = context;

  return [
    {
      title: `Delivery ${delivery.deliveryNumber}`,
      content: [
        `Delivery ${delivery.deliveryNumber} for order ${order.orderNumber} at ${order.siteName}.`,
        `Delivery status: ${formatStatus(delivery.status)}.`,
        `Carrier: ${delivery.carrier}.`,
        `Scheduled: ${delivery.scheduledDate}.`,
        delivery.deliveredAt ? `Delivered at: ${delivery.deliveredAt.toISOString()}.` : "",
        delivery.notes ? `Notes: ${delivery.notes}` : "",
      ].filter(Boolean).join("\n"),
    },
    ...items.map((item) => ({
      title: `${delivery.deliveryNumber} — ${item.name}`,
      content: [
        `Delivery ${delivery.deliveryNumber} (${order.siteName}).`,
        `${item.name} (${item.sku}): shipped ${item.quantityShipped}, received ${item.quantityReceived}, status ${item.status}.`,
        item.issueReason ? `Issue: ${item.issueReason}` : "",
      ].filter(Boolean).join("\n"),
    })),
  ];
}

export function formatSiteContextForLlm(context: SiteContext): AnswerContext[] {
  return context.orders.flatMap((order) => formatOrderContextForLlm(order));
}

export function buildOrderIndexChunks(context: OrderContext): string[] {
  const { order, lines, deliveryDetails } = context;
  const chunks: string[] = [];

  const orderedItems = lines
    .map((line) => `${line.quantityOrdered}x ${line.name} (${line.sku})`)
    .join(", ");

  chunks.push(
    [
      `Order ${order.orderNumber} for site ${order.siteName}.`,
      `Order status: ${formatStatus(order.status)}.`,
      `Ordered items: ${orderedItems}.`,
      order.notes ? `Order notes: ${order.notes}` : "",
    ].filter(Boolean).join("\n"),
  );

  for (const { delivery, items } of deliveryDetails) {
    for (const item of items) {
      chunks.push(
        [
          `Order ${order.orderNumber} (${order.siteName}).`,
          `Delivery ${delivery.deliveryNumber}: ${formatStatus(delivery.status)}, scheduled ${delivery.scheduledDate}, carrier ${delivery.carrier}.`,
          `${item.name} (${item.sku}): shipped ${item.quantityShipped}, received ${item.quantityReceived}, status ${item.status}.`,
          item.issueReason ? item.issueReason : "",
        ].filter(Boolean).join(" "),
      );
    }
  }

  return chunks;
}
