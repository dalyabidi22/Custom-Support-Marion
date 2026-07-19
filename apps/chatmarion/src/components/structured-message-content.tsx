import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

const SECTION_TITLES = /^(Ordered|Deliveries|Items|Issues|Follow-up|Delivery ·|Next delivery)/;
const BOLD_LINE = /^(ORD-|DEL-|Status:|Carrier:|Scheduled:|Delivered:)/;
const ORDER_HEADER = /^ORD-\d{4}-\d{3} · /;

function isBoldLine(line: string) {
  return SECTION_TITLES.test(line)
    || BOLD_LINE.test(line)
    || ORDER_HEADER.test(line)
    || line.startsWith("Next delivery");
}

function isBulletLine(line: string) {
  return line.startsWith("• ");
}

type Props = {
  content: string;
  className?: string;
};

export function StructuredMessageContent({ content, className }: Props) {
  const blocks = content.split("\n\n");

  return (
    <View className={cn("gap-3", className)}>
      {blocks.map((block, blockIndex) => {
        const lines = block.split("\n").filter((line) => line.length > 0);

        return (
          <View key={`${blockIndex}-${lines[0] ?? "empty"}`} className="gap-1">
            {lines.map((line, lineIndex) => (
              <Text
                key={`${blockIndex}-${lineIndex}`}
                className={cn(
                  "text-[16px] leading-[22px] text-[#1C1C1E]",
                  isBoldLine(line) && "font-semibold",
                  isBulletLine(line) && "pl-1",
                )}
              >
                {line}
              </Text>
            ))}
          </View>
        );
      })}
    </View>
  );
}

export function isStructuredLogisticsMessage(content: string) {
  return /^(ORD-|DEL-|Delivery ·)/m.test(content)
    || /^(Ordered|Deliveries|Items|Issues|Follow-up)\n/m.test(content);
}
