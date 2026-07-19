/// <reference types="jest" />

import { render, screen } from "@testing-library/react-native";
import { ChatAvatar } from "./chat-avatar";

it("renders the first letter of the label", async () => {
  await render(<ChatAvatar label="Marion" variant="assistant" />);
  expect(screen.getByText("M")).toBeOnTheScreen();
});
