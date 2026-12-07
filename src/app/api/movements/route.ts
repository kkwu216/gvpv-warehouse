import { isLocale, t, type Locale } from "@/i18n/messages";
import { isActor, requireApiActor } from "@/lib/actor";
import { listMovements, type Movement, type MovementFilters } from "@/lib/inventory";
import { formatVietnamDt } from "@/lib/labels";

function filtersFrom(url: URL, forExport: boolean): MovementFilters {
  const direction = url.searchParams.get("direction") ?? "";
  const mold = url.searchParams.get("mold") ?? "";
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const limit = Number(url.searchParams.get("limit") ?? (forExport ? "5000" : "100"));
  return {
    direction: direction === "in" || direction === "out" ? direction : "",
    mold,
    from: from || undefined,
    to: to || undefined,
    limit: Number.isFinite(limit) ? limit : forExport ? 5000 : 100,
    forExport,
  };
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

function toCsv(rows: Movement[], locale: Locale): string {
  const header = [
    t("drNumber", locale),
    t("moldNumber", locale),
    t("filterType", locale),
    t("dateTime", locale),
    t("plateLabel", locale),
  ];
  const lines = rows.map((row) =>
    [
      row.dr_number ?? "",
      row.mold_number,
      row.direction === "in" ? t("movementIn", locale) : t("movementOut", locale),
      formatVietnamDt(row.occurred_at),
      row.truck_plate,
    ]
      .map(csvCell)
      .join(","),
  );
  return `\uFEFF${[header.join(","), ...lines].join("\r\n")}\r\n`;
}

export async function GET(request: Request) {
  const actor = await requireApiActor(request);
  if (!isActor(actor)) return actor;
  const url = new URL(request.url);
  const asCsv = url.searchParams.get("format") === "csv";
  const rows = await listMovements(filtersFrom(url, asCsv));
  if (asCsv) {
    const lang = url.searchParams.get("lang") ?? "";
    const locale: Locale = isLocale(lang) ? lang : "zh";
    return new Response(toCsv(rows, locale), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": "attachment; filename=\"movements.csv\"",
        "cache-control": "no-store",
      },
    });
  }
  return Response.json(rows, { headers: { "cache-control": "no-store" } });
}

export async function POST() {
  return Response.json({ error: "ERR_FORBIDDEN" }, { status: 403 });
}
