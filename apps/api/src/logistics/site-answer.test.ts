import { expect, it } from "vitest";
import type { SiteContext } from "./site-context.js";
import { buildSiteAnswer } from "./site-answer.js";
import type { OrderContext } from "./order-context.js";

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
        {
          sku: "TL-HAM-001",
          name: "Claw Hammer 16oz",
          quantityShipped: 10,
          quantityReceived: 0,
          status: "missing",
          issueReason: "Hammer stock unavailable at warehouse.",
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
        {
          sku: "TL-HAM-001",
          name: "Claw Hammer 16oz",
          quantityShipped: 10,
          quantityReceived: 0,
          status: "pending",
          issueReason: null,
        },
      ],
    },
  ],
};

const siteContext: SiteContext = {
  siteName: "Riverside Tower",
  orders: [riversideOrder],
};

it("returns next scheduled delivery for a site", () => {
  const answer = buildSiteAnswer(
    "When is the next delivery for Riverside Tower?",
    siteContext,
  );

  expect(answer).toContain("Riverside Tower");
  expect(answer).toContain("DEL-2024-002");
  expect(answer).toContain("2026-07-07");
});

it("returns a brief site summary for general questions", () => {
  const answer = buildSiteAnswer(
    "Tell me about Riverside Tower",
    siteContext,
  );

  expect(answer).toContain("ORD-2024-001");
  expect(answer).not.toContain("Next delivery");
});
