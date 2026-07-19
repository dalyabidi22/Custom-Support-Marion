import { expect, it } from "vitest";
import type { OrderContext } from "./order-context.js";
import { buildOrderIndexChunks } from "./format-context.js";

const sampleOrder: OrderContext = {
  order: {
    id: "order-a",
    orderNumber: "ORD-2024-001",
    siteName: "Riverside Tower",
    status: "partially_delivered",
    orderedAt: new Date("2026-06-25T18:45:23.291Z"),
    notes: null,
  },
  lines: [
    { sku: "TL-HAM-001", name: "Claw Hammer 16oz", category: "Hand Tools", quantityOrdered: 10 },
    { sku: "TL-HLV-004", name: "Safety Helmet", category: "PPE", quantityOrdered: 8 },
  ],
  deliveryDetails: [
    {
      delivery: {
        id: "del-1",
        deliveryNumber: "DEL-2024-001",
        orderId: "order-a",
        status: "partial",
        scheduledDate: "2026-07-02",
        deliveredAt: new Date("2026-07-02T12:00:00Z"),
        carrier: "BuildTrans Logistics",
        notes: null,
      },
      items: [
        { sku: "TL-HLV-004", name: "Safety Helmet", quantityShipped: 8, quantityReceived: 8, status: "received", issueReason: null },
        { sku: "TL-HAM-001", name: "Claw Hammer 16oz", quantityShipped: 10, quantityReceived: 0, status: "missing", issueReason: "Out of stock." },
      ],
    },
  ],
};

it("creates one summary chunk plus one chunk per delivery line", () => {
  const chunks = buildOrderIndexChunks(sampleOrder);

  expect(chunks).toHaveLength(3);
  expect(chunks[0]).toContain("ORD-2024-001");
  expect(chunks[1]).toContain("Safety Helmet");
  expect(chunks[2]).toContain("Claw Hammer");
  expect(chunks[2]).toContain("Out of stock");
});
