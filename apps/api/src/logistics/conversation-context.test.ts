import { expect, it } from "vitest";
import {
  isFollowUpQuestion,
  resolveConversationFocus,
} from "./conversation-context.js";

it("extracts the most recent delivery and order from conversation history", async () => {
  const focus = await resolveConversationFocus([
    { role: "user", content: "I have not receive DEL-2024-001" },
    {
      role: "assistant",
      content: "DEL-2024-001 is for order ORD-2024-001 at Riverside Tower.",
    },
  ]);

  expect(focus).toEqual({
    deliveryNumber: "DEL-2024-001",
  });
});

it("does not inherit order ids from assistant rag replies", async () => {
  const focus = await resolveConversationFocus([
    {
      role: "assistant",
      content: "Order ORD-2024-004 (Metro Parking Structure). Delivery DEL-2024-005: scheduled 2026-07-13.",
    },
  ]);

  expect(focus).toBeNull();
});

it("detects timing and asset follow-up questions", () => {
  expect(isFollowUpQuestion("When I receive the hammers")).toBe(true);
  expect(isFollowUpQuestion("Delivery for this order")).toBe(true);
  expect(isFollowUpQuestion("Sunday available for delivery")).toBe(false);
  expect(isFollowUpQuestion("Sunday 2026-07-21")).toBe(false);
  expect(isFollowUpQuestion("Delivery")).toBe(false);
  expect(isFollowUpQuestion("What is the status of DEL-2024-003?")).toBe(false);
  expect(isFollowUpQuestion("hello")).toBe(false);
});

it("extracts order focus from structured assistant replies", async () => {
  const focus = await resolveConversationFocus([
    { role: "user", content: "Order ord-2024-004" },
    {
      role: "assistant",
      content: [
        "ORD-2024-004 · Metro Parking Structure",
        "Status: pending",
        "",
        "Ordered",
        "• 6× Claw Hammer 16oz",
      ].join("\n"),
    },
  ]);

  expect(focus?.orderNumber).toBe("ORD-2024-004");
});
