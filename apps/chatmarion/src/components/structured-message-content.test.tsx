/// <reference types="jest" />

import { render, screen } from "@testing-library/react-native";
import {
  isStructuredLogisticsMessage,
  StructuredMessageContent,
} from "./structured-message-content";

const structuredAnswer = [
  "ORD-2024-002 · Harbor Bridge Retrofit",
  "Status: confirmed",
  "",
  "Ordered",
  "• 3× Circular Saw 7-1/4",
  "",
  "Deliveries · DEL-2024-003",
  "• 0/3× Circular Saw 7-1/4",
].join("\n");

it("detects structured logistics messages", () => {
  expect(isStructuredLogisticsMessage(structuredAnswer)).toBe(true);
  expect(isStructuredLogisticsMessage("Hello! I'm Marion")).toBe(false);
});

it("renders section titles and bullet lines", async () => {
  await render(<StructuredMessageContent content={structuredAnswer} />);

  expect(screen.getByText("Ordered")).toBeOnTheScreen();
  expect(screen.getByText("• 3× Circular Saw 7-1/4")).toBeOnTheScreen();
  expect(screen.getByText("Deliveries · DEL-2024-003")).toBeOnTheScreen();
});
