import type { MessageKey } from "@/i18n/messages";
import type { Role } from "./roles";

export function formatDt(iso: string, locale: string) {
  const tag = locale === "zh" ? "zh-TW" : locale === "vi" ? "vi-VN" : "en-US";
  return new Date(iso).toLocaleString(tag, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function roleLabel(role: Role, translate: (key: MessageKey) => string) {
  switch (role) {
    case "admin":
      return translate("roleAdmin");
    case "main":
      return translate("roleMain");
    case "external":
      return translate("roleExternal");
    default:
      return translate("roleViewer");
  }
}
