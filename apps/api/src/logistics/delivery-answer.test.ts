import { expect, it } from "vitest";
import type { DeliveryContext } from "./delivery-context.js";
import { buildDeliveryAnswer } from "./delivery-answer.js";

const harborDelivery: DeliveryContext = {
  delivery: {
    id: "del-3",
    deliveryNumber: "DEL-2024-003",
    orderId: "order-b",
    status: "delivered",
    scheduledDate: "2026-07-01",
    deliveredAt: new Date("2026-07-01T14:00:00Z"),
    carrier: "Harbor Freight Co",
    notes: null,
  },
  order: {
    id: "order-b",
    orderNumber: "ORD-2024-002",
    siteName: "Harbor Bridge Retrofit",
    status: "delivered",
    orderedAt: new Date("2026-06-20T10:00:00Z"),
    notes: null,
  },
  items: [
    {
      sku: "TL-WLD-001",
      name: "Welding Mask",
      quantityShipped: 5,
      quantityReceived: 5,
      status: "received",
      issueReason: null,
    },
  ],
};

it("summarizes delivery status", () => {
  const answer = buildDeliveryAnswer(
    "What is the status of delivery DEL-2024-003?",
    harborDelivery,
  );

  expect(answer).toContain("DEL-2024-003");
  expect(answer).toContain("ORD-2024-002");
  expect(answer).toContain("Harbor Bridge Retrofit");
  expect(answer).toContain("delivered");
  expect(answer).toContain("Welding Mask");
});
