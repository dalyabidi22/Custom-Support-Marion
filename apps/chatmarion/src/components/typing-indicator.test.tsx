/// <reference types="jest" />

import { render, screen } from "@testing-library/react-native";
import { TypingIndicator } from "./typing-indicator";

it("renders the typing accessibility label", async () => {
  await render(<TypingIndicator />);
  expect(screen.getByLabelText("Marion is typing")).toBeOnTheScreen();
});
