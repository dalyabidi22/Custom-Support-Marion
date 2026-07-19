/// <reference types="jest" />

import { render, screen } from "@testing-library/react-native";
import { MessageBubble } from "./message-bubble";

it("renders assistant message content", async () => {
  await render(<MessageBubble message={{ role: "assistant", content: "Hi there" }} />);
  expect(screen.getByText("Hi there")).toBeOnTheScreen();
});
