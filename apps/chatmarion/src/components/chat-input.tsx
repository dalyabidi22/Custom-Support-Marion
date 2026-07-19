import { useState } from "react";
import { Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/utils";

type Props = { onSend: (text: string) => void; loading: boolean };

export function ChatInput({ onSend, loading }: Props) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const canSend = text.trim().length > 0 && !loading;

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    onSend(trimmed);
    setText("");
  };

  return (
    <View
      className="border-t border-[#D1D1D6] bg-[#F2F2F7] px-3 pt-2"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
    >
      <View className="flex-row items-end gap-2">
        <View className="min-h-[44px] flex-1 flex-row items-end rounded-[22px] border border-[#D1D1D6] bg-white px-4 py-2">
          <TextInput
            className="max-h-28 flex-1 text-[16px] leading-[22px] text-[#1C1C1E]"
            placeholder="Message"
            placeholderTextColor="#8E8E93"
            value={text}
            onChangeText={setText}
            onSubmitEditing={handleSend}
            editable={!loading}
            multiline
            blurOnSubmit={Platform.OS === "ios"}
            returnKeyType="send"
            accessibilityLabel="Message input"
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          className={cn(
            "mb-0.5 h-9 w-9 items-center justify-center rounded-full",
            canSend ? "bg-[#007AFF]" : "bg-[#C7C7CC]",
          )}
          disabled={!canSend}
          onPress={handleSend}
        >
          <View
            className={cn(
              "ml-0.5 h-3 w-3 rotate-[-45deg] border-r-2 border-t-2",
              canSend ? "border-white" : "border-[#F2F2F7]",
            )}
          />
        </Pressable>
      </View>
    </View>
  );
}
