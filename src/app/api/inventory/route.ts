import { isLocale, t, type Locale } from "@/i18n/messages";
import { isActor, requireApiActor } from "@/lib/actor";
import { listInStockMolds, type InStockFilters, type InStockMold } from "@/lib/inventory";

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

/** Vietnam local time, so Excel shows the move-in date without a UTC shift. */
function moveInDate(iso: string): string {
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

function toCsv(rows: InStockMold[], locale: Locale): string {
  const header = [t("moldNumber", locale), t("drNumber", locale), t("movedInAt", locale)];
  const lines = rows.map((row) =>
    [row.mold_number, row.dr_number ?? "", moveInDate(row.occurred_at)].map(csvCell).join(","),
  );
  return `\uFEFF${[header.join(","), ...lines].join("\r\n")}\r\n`;
}

function filtersFrom(url: URL, forExport: boolean): InStockFilters {
  const mold = url.searchParams.get("mold") ?? "";
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const limit = Number(url.searchParams.get("limit") ?? (forExport ? "5000" : ""));
  return {
    mold,
    from: from || undefined,
    to: to || undefined,
    limit: forExport ? (Number.isFinite(limit) ? Math.min(limit, 5000) : 5000) : undefined,
  };
}

export async function GET(request: Request) {
  const actor = await requireApiActor(request);
  if (!isActor(actor)) return actor;
  const url = new URL(request.url);
  const asCsv = url.searchParams.get("format") === "csv";
  const rows = await listInStockMolds(filtersFrom(url, asCsv));
  if (asCsv) {
    const lang = url.searchParams.get("lang") ?? "";
    const locale: Locale = isLocale(lang) ? lang : "zh";
    return new Response(toCsv(rows, locale), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": "attachment; filename=\"molds-in-warehouse.csv\"",
        "cache-control": "no-store",
      },
    });
  }
  return Response.json(rows, { headers: { "cache-control": "no-store" } });
}
