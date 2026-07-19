import { expect, it } from "vitest";
import {
  isDeliveryQuestion,
  isGeneralSchedulingQuestion,
  isReceiveTimingQuestion,
  parseOrderNumber,
} from "./parse-entities.js";

it("parses full and partial order numbers", () => {
  expect(parseOrderNumber("Order ord-2024-004")).toBe("ORD-2024-004");
  expect(parseOrderNumber("When order 2024-004")).toBe("ORD-2024-004");
  expect(parseOrderNumber("ORD-2024-001")).toBe("ORD-2024-001");
  expect(parseOrderNumber("random text")).toBeNull();
});

it("detects delivery and timing follow-up questions", () => {
  expect(isDeliveryQuestion("Delivery for this order")).toBe(true);
  expect(isReceiveTimingQuestion("When I receive ?")).toBe(true);
  expect(isDeliveryQuestion("hello")).toBe(false);
});

it("detects general scheduling questions", () => {
  expect(isGeneralSchedulingQuestion("Sunday available for delivery")).toBe(true);
  expect(isGeneralSchedulingQuestion("Sunday 2026-07-21")).toBe(true);
  expect(isGeneralSchedulingQuestion("Delivery")).toBe(true);
  expect(isGeneralSchedulingQuestion("When I receive the hammers")).toBe(false);
});
