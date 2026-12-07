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

/** Vietnam local time for Excel, so the file does not shift with the downloader's timezone. */
export function formatVietnamDt(iso: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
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
