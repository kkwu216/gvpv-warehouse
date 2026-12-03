import { isLocale, t, type Locale } from "@/i18n/messages";
import { isActor, requireApiActor } from "@/lib/actor";
import { listInStockMolds, type InStockMold } from "@/lib/inventory";

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

function toCsv(rows: InStockMold[], locale: Locale): string {
  const header = [t("moldNumber", locale), t("drNumber", locale)];
  const lines = rows.map((row) =>
    [row.mold_number, row.dr_number ?? ""].map(csvCell).join(","),
  );
  return `\uFEFF${[header.join(","), ...lines].join("\r\n")}\r\n`;
}

export async function GET(request: Request) {
  const actor = await requireApiActor(request);
  if (!isActor(actor)) return actor;
  const url = new URL(request.url);
  const rows = await listInStockMolds();
  if (url.searchParams.get("format") === "csv") {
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
