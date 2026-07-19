import { View } from "react-native";
import { ChatAvatar } from "@/components/chat-avatar";

export function TypingIndicator() {
  return (
    <View className="mb-1 flex-row items-end gap-2">
      <ChatAvatar label="Marion" variant="assistant" size="sm" />
      <View className="rounded-2xl rounded-bl-md border border-[#E5E5EA] bg-white px-4 py-3 shadow-sm shadow-black/5">
        <View
          accessibilityLabel="Marion is typing"
          className="flex-row items-center gap-1.5"
        >
          <View className="h-2 w-2 rounded-full bg-[#8E8E93]" />
          <View className="h-2 w-2 rounded-full bg-[#AEAEB2]" />
          <View className="h-2 w-2 rounded-full bg-[#C7C7CC]" />
        </View>
      </View>
    </View>
  );
}
