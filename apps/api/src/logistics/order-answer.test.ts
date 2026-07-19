import { expect, it } from "vitest";
import type { OrderContext } from "./order-context.js";
import { buildOrderAnswer } from "./order-answer.js";

const riversideOrder: OrderContext = {
  order: {
    id: "order-a",
    orderNumber: "ORD-2024-001",
    siteName: "Riverside Tower",
    status: "partially_delivered",
    orderedAt: new Date("2026-06-25T18:45:23.291Z"),
    notes: "Priority framing phase.",
  },
  lines: [
    { sku: "TL-HAM-001", name: "Claw Hammer 16oz", category: "Hand Tools", quantityOrdered: 10 },
    { sku: "TL-HLV-004", name: "Safety Helmet", category: "PPE", quantityOrdered: 8 },
    { sku: "TL-DRL-002", name: "Cordless Drill 18V", category: "Power Tools", quantityOrdered: 4 },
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
        { sku: "TL-DRL-002", name: "Cordless Drill 18V", quantityShipped: 4, quantityReceived: 4, status: "received", issueReason: null },
        {
          sku: "TL-HAM-001",
          name: "Claw Hammer 16oz",
          quantityShipped: 10,
          quantityReceived: 0,
          status: "missing",
          issueReason: "Hammer stock unavailable at warehouse; replenishment expected in 5 days.",
        },
      ],
    },
    {
      delivery: {
        id: "del-2",
        deliveryNumber: "DEL-2024-002",
        orderId: "order-a",
        status: "scheduled",
        scheduledDate: "2026-07-07",
        deliveredAt: null,
        carrier: "BuildTrans Logistics",
        notes: "Follow-up shipment for missing hammers.",
      },
      items: [
        { sku: "TL-HAM-001", name: "Claw Hammer 16oz", quantityShipped: 10, quantityReceived: 0, status: "pending", issueReason: null },
      ],
    },
  ],
};

it("summarizes the order and explains missing hammers", () => {
  const answer = buildOrderAnswer(
    "Why no hammers on ORD-2024-001?",
    riversideOrder,
  );

  expect(answer).toContain("ORD-2024-001 · Riverside Tower");
  expect(answer).toContain("partially delivered");
  expect(answer).toContain("10× Claw Hammer 16oz");
  expect(answer).toContain("DEL-2024-001");
  expect(answer).toContain("not received");
  expect(answer).toContain("Hammer stock unavailable at warehouse");
  expect(answer).toContain("DEL-2024-002");
  expect(answer).toContain("Issues");
  expect(answer).toContain("Follow-up");
});

it("answers hammer timing follow-ups from order context", () => {
  const answer = buildOrderAnswer(
    "When I receive the hammers",
    riversideOrder,
  );

  expect(answer).toContain("ORD-2024-001");
  expect(answer).toContain("DEL-2024-002");
  expect(answer).toContain("2026-07-07");
  expect(answer).toContain("Claw Hammer");
});

it("answers pronoun timing follow-ups with scheduled deliveries", () => {
  const answer = buildOrderAnswer(
    "When will they arrive?",
    riversideOrder,
  );

  expect(answer).toContain("DEL-2024-002");
  expect(answer).toContain("2026-07-07");
});

it("gives a brief order summary without missing-item detail", () => {
  const answer = buildOrderAnswer(
    "Tell me about ORD-2024-001",
    riversideOrder,
  );

  expect(answer).toContain("Riverside Tower");
  expect(answer).not.toContain("Based on");
});

const metroOrder: OrderContext = {
  order: {
    id: "order-d",
    orderNumber: "ORD-2024-004",
    siteName: "Metro Parking Structure",
    status: "pending",
    orderedAt: new Date("2026-07-04T10:00:00Z"),
    notes: null,
  },
  lines: [
    { sku: "TL-HAM-001", name: "Claw Hammer 16oz", category: "Hand Tools", quantityOrdered: 6 },
    { sku: "TL-WBL-009", name: "Wheelbarrow", category: "Equipment", quantityOrdered: 5 },
  ],
  deliveryDetails: [
    {
      delivery: {
        id: "del-5",
        deliveryNumber: "DEL-2024-005",
        orderId: "order-d",
        status: "scheduled",
        scheduledDate: "2026-07-12",
        deliveredAt: null,
        carrier: "BuildTrans Logistics",
        notes: null,
      },
      items: [
        { sku: "TL-HAM-001", name: "Claw Hammer 16oz", quantityShipped: 6, quantityReceived: 0, status: "pending", issueReason: null },
        { sku: "TL-WBL-009", name: "Wheelbarrow", quantityShipped: 5, quantityReceived: 0, status: "pending", issueReason: null },
      ],
    },
  ],
};

it("returns delivery details when asked about deliveries", () => {
  const answer = buildOrderAnswer("Delivery for this order", metroOrder, { compact: true });

  expect(answer).toContain("Deliveries · DEL-2024-005");
  expect(answer).toContain("Claw Hammer 16oz");
  expect(answer).not.toContain("Ordered");
});

it("returns one grouped timing follow-up per delivery", () => {
  const answer = buildOrderAnswer("When I receive ?", metroOrder, { compact: true });

  expect(answer).toContain("Follow-up");
  expect(answer).toContain("DEL-2024-005");
  expect(answer).toContain("2026-07-12");
  expect(answer).toContain("Wheelbarrow");
  expect(answer.match(/DEL-2024-005/g)?.length).toBe(1);
  expect(answer).not.toContain("Ordered");
});
