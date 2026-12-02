import { isActor, requireApiActor } from "@/lib/actor";
import { isSheetsBackupConfigured, syncAllDeliveryRequests } from "@/lib/sheets-backup";

/** Admin-only full backfill of DR-related rows into the configured Google Sheet. */
export async function POST(request: Request) {
  const actor = await requireApiActor(request, ["admin"]);
  if (!isActor(actor)) return actor;

  if (!isSheetsBackupConfigured()) {
    return Response.json(
      {
        error: "ERR_SHEETS_NOT_CONFIGURED",
        hint: "Set GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY",
      },
      { status: 503 },
    );
  }

  const result = await syncAllDeliveryRequests();
  return Response.json(result, {
    status: result.failed > 0 ? 207 : 200,
    headers: { "cache-control": "no-store" },
  });
}

export async function GET(request: Request) {
  const actor = await requireApiActor(request, ["admin"]);
  if (!isActor(actor)) return actor;
  return Response.json(
    { configured: isSheetsBackupConfigured() },
    { headers: { "cache-control": "no-store" } },
  );
}
