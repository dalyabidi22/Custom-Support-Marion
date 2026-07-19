export function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

export function formatBulletList(items: string[]) {
  return items.map((item) => `• ${item}`).join("\n");
}

export function formatSection(title: string, body: string) {
  return `${title}\n${body}`;
}

export function formatOrderHeader(
  orderNumber: string,
  siteName: string,
  status: string,
) {
  return [
    `${orderNumber} · ${siteName}`,
    `Status: ${formatStatus(status)}`,
  ].join("\n");
}

export function formatDeliveryHeader(deliveryNumber: string) {
  return `Delivery · ${deliveryNumber}`;
}

export function formatCompactOrderRef(orderNumber: string, siteName: string) {
  return `${orderNumber} · ${siteName}`;
}
