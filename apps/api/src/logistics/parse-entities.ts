export function parseOrderNumber(message: string): string | null {
  const full = message.match(/\b(ORD-\d{4}-\d{3})\b/i);
  if (full?.[1]) return full[1].toUpperCase();

  const partial = message.match(/(?:\border\b|\bord\b)[^\d]*(\d{4}-\d{3})\b/i);
  if (partial?.[1]) return `ORD-${partial[1]}`;

  return null;
}

export function isGeneralSchedulingQuestion(message: string) {
  const trimmed = message.trim();
  if (trimmed.length === 0) return false;

  if (/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|weekend|weekday)\b/i.test(message)) {
    return true;
  }

  if (/\b\d{4}-\d{2}-\d{2}\b/.test(message)) {
    return true;
  }

  if (/\b(available|availability|open|closed)\b/i.test(message)
    && /\b(deliver|delivery|depot|pickup|pick-up)\b/i.test(message)) {
    return true;
  }

  if (/^(delivery|deliveries)$/i.test(trimmed)) {
    return true;
  }

  return false;
}

export function isDeliveryQuestion(message: string) {
  if (isGeneralSchedulingQuestion(message)) return false;

  return /\b(deliver(y|ies|ed)|shipment|shipments|tracking)\b/i.test(message)
    || /\b(for|about)\s+(this|that|the)\s+order\b/i.test(message);
}

export function isReceiveTimingQuestion(message: string) {
  return /\b(when|what time|how long|will i|do i get|arrive|arriving|coming|expected|eta)\b/i.test(message)
    || /\b(receive|receiving|get|getting)\b/i.test(message);
}

export function parseDeliveryNumber(message: string): string | null {
  const match = message.match(/\b(DEL-\d{4}-\d{3})\b/i);
  return match?.[1]?.toUpperCase() ?? null;
}

export function mentionsMissingItems(message: string) {
  return /\b(missing|not received|no |without|why|didn't|did not)\b/i.test(message);
}

export function mentionsAsset(message: string, assetName: string) {
  const tokens = assetName.toLowerCase().split(/\s+/).filter((token) => token.length > 3);
  const lower = message.toLowerCase();
  return tokens.some((token) => lower.includes(token));
}
