import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { ChatAvatar } from "@/components/chat-avatar";
import {
  isStructuredLogisticsMessage,
  StructuredMessageContent,
} from "@/components/structured-message-content";
import { cn } from "@/lib/utils";

export type ChatSource = {
  documentId: string;
  title: string;
  content: string;
};

type Props = {
  message: {
    role: "user" | "assistant";
    content: string;
    sources?: ChatSource[];
  };
  showAvatar?: boolean;
};

export function MessageBubble({ message, showAvatar = true }: Props) {
  const isUser = message.role === "user";

  return (
    <View
      className={cn(
        "mb-1 flex-row gap-2",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      {!isUser && showAvatar ? (
        <ChatAvatar label="Marion" variant="assistant" size="sm" className="mt-1" />
      ) : !isUser ? (
        <View className="w-8" />
      ) : null}

      <View className={cn("max-w-[78%]", isUser ? "items-end" : "items-start")}>
        <View
          className={cn(
            "px-4 py-2.5 shadow-sm shadow-black/5",
            isUser
              ? "rounded-2xl rounded-br-md bg-[#007AFF]"
              : "rounded-2xl rounded-bl-md border border-[#E5E5EA] bg-white",
          )}
        >
          {isUser ? (
            <Text className="text-[16px] leading-[22px] text-white">
              {message.content}
            </Text>
          ) : isStructuredLogisticsMessage(message.content) ? (
            <StructuredMessageContent content={message.content} />
          ) : (
            <Text className="text-[16px] leading-[22px] font-semibold text-[#1C1C1E]">
              {message.content}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}
