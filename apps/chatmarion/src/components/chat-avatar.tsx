import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  variant?: "user" | "assistant";
  size?: "sm" | "md" | "lg";
  className?: string;
};

const SIZE = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
} as const;

const VARIANT = {
  user: "bg-[#007AFF]",
  assistant: "bg-[#34C759]",
} as const;

export function ChatAvatar({
  label,
  variant = "assistant",
  size = "md",
  className,
}: Props) {
  const initial = label.trim().charAt(0).toUpperCase() || "?";

  return (
    <View
      className={cn(
        "items-center justify-center rounded-full",
        SIZE[size],
        VARIANT[variant],
        className,
      )}
    >
      <Text className="text-sm font-semibold text-white">{initial}</Text>
    </View>
  );
}
