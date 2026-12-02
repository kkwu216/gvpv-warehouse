import type { MessageKey } from "@/i18n/messages";

export function errorText(
  translate: (key: MessageKey) => string,
  data: { error?: string; mold?: string } | null | undefined,
  fallback: string,
): string {
  const code = data?.error ?? "";
  if (!code.startsWith("ERR_")) return fallback;
  const text = translate(code as MessageKey);
  if (!text) return fallback;
  return data?.mold ? `${text} (${data.mold})` : text;
}
