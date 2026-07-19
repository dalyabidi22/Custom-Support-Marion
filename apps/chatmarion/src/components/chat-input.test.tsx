/// <reference types="jest" />

import { render, screen, userEvent } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ChatInput } from "./chat-input";

it("calls onSend with the typed text", async () => {
  const onSend = jest.fn();
  const user = userEvent.setup();
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ChatInput onSend={onSend} loading={false} />
    </SafeAreaProvider>,
  );
  await user.type(screen.getByLabelText("Message input"), "Hello");
  await user.press(screen.getByRole("button", { name: "Send message" }));
  expect(onSend).toHaveBeenCalledWith("Hello");
});
