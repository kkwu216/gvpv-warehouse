import { SignJWT, importPKCS8 } from "jose";
import { asId, asIso, asIsoOrNull, asText } from "./coerce";
import { sql } from "./db";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_BASE = "https://sheets.googleapis.com/v4/spreadsheets";

const SHEET_HEADERS = {
  delivery_requests: [
    "id",
    "dr_number",
    "direction",
    "status",
    "truck_plate",
    "transport_note",
    "requester_id",
    "requester_name",
    "created_at",
    "occurred_at",
    "actual_truck_plate",
    "signatory",
    "operator_id",
    "operator_name",
    "completed_at",
    "discrepancy_note",
    "resolution_note",
    "synced_at",
  ],
  delivery_request_lines: [
    "id",
    "request_id",
    "dr_number",
    "mold_number",
    "quantity",
    "synced_at",
  ],
  delivery_request_events: [
    "id",
    "request_id",
    "dr_number",
    "actor_id",
    "actor_name",
    "event_type",
    "note",
    "created_at",
    "synced_at",
  ],
  movements: [
    "id",
    "request_id",
    "dr_number",
    "mold_number",
    "direction",
    "occurred_at",
    "truck_plate",
    "created_at",
    "synced_at",
  ],
} as const;

type SheetName = keyof typeof SHEET_HEADERS;

type SheetsConfig = {
  spreadsheetId: string;
  clientEmail: string;
  privateKey: string;
};

type TokenCache = { accessToken: string; expiresAt: number };

let tokenCache: TokenCache | null = null;

function cell(value: string | number | null | undefined): string | number {
  if (value == null) return "";
  return value;
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizePrivateKey(raw: string): string {
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, "\n");
}

export function getSheetsConfig(): SheetsConfig | null {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim();
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKeyRaw = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  if (!spreadsheetId || !clientEmail || !privateKeyRaw?.trim()) return null;
  return {
    spreadsheetId,
    clientEmail,
    privateKey: normalizePrivateKey(privateKeyRaw),
  };
}

export function isSheetsBackupConfigured(): boolean {
  return getSheetsConfig() != null;
}

async function getAccessToken(config: SheetsConfig): Promise<string> {
  const skewMs = 60_000;
  if (tokenCache && tokenCache.expiresAt > Date.now() + skewMs) {
    return tokenCache.accessToken;
  }

  const key = await importPKCS8(config.privateKey, "RS256");
  const assertion = await new SignJWT({ scope: SHEETS_SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(config.clientEmail)
    .setSubject(config.clientEmail)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);

  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sheets token exchange failed (${res.status}): ${text}`);
  }
  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!json.access_token) throw new Error("Sheets token response missing access_token");
  const expiresIn = Number(json.expires_in ?? 3600);
  tokenCache = {
    accessToken: json.access_token,
    expiresAt: Date.now() + expiresIn * 1000,
  };
  return tokenCache.accessToken;
}

async function sheetsFetch(
  config: SheetsConfig,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const token = await getAccessToken(config);
  const res = await fetch(`${SHEETS_BASE}/${config.spreadsheetId}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  return res;
}

async function ensureSheetHeaders(config: SheetsConfig, sheet: SheetName): Promise<void> {
  const res = await sheetsFetch(config, `/values/${encodeURIComponent(`${sheet}!A1:A1`)}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sheets read ${sheet} header failed (${res.status}): ${text}`);
  }
  const json = (await res.json()) as { values?: string[][] };
  const a1 = json.values?.[0]?.[0]?.trim();
  if (a1) return;

  const write = await sheetsFetch(
    config,
    `/values/${encodeURIComponent(`${sheet}!A1`)}?valueInputOption=RAW`,
    {
      method: "PUT",
      body: JSON.stringify({ values: [SHEET_HEADERS[sheet]] }),
    },
  );
  if (!write.ok) {
    const text = await write.text();
    throw new Error(`Sheets write ${sheet} header failed (${write.status}): ${text}`);
  }
}

async function readIdColumn(config: SheetsConfig, sheet: SheetName): Promise<Map<number, number>> {
  await ensureSheetHeaders(config, sheet);
  const res = await sheetsFetch(config, `/values/${encodeURIComponent(`${sheet}!A2:A`)}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sheets read ${sheet} ids failed (${res.status}): ${text}`);
  }
  const json = (await res.json()) as { values?: string[][] };
  const map = new Map<number, number>();
  for (let i = 0; i < (json.values?.length ?? 0); i++) {
    const raw = json.values![i]?.[0];
    const id = Number(raw);
    if (Number.isSafeInteger(id) && id > 0) map.set(id, i + 2);
  }
  return map;
}

async function upsertRows(
  config: SheetsConfig,
  sheet: SheetName,
  rows: Array<Array<string | number>>,
): Promise<{ updated: number; appended: number }> {
  if (rows.length === 0) return { updated: 0, appended: 0 };

  const idToRow = await readIdColumn(config, sheet);
  const updates: Array<{ range: string; values: Array<Array<string | number>> }> = [];
  const appends: Array<Array<string | number>> = [];

  for (const row of rows) {
    const id = Number(row[0]);
    const existing = idToRow.get(id);
    if (existing) {
      updates.push({
        range: `${sheet}!A${existing}`,
        values: [row],
      });
    } else {
      appends.push(row);
    }
  }

  let updated = 0;
  if (updates.length > 0) {
    const res = await sheetsFetch(config, `/values:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({
        valueInputOption: "RAW",
        data: updates,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Sheets batchUpdate ${sheet} failed (${res.status}): ${text}`);
    }
    updated = updates.length;
  }

  let appended = 0;
  if (appends.length > 0) {
    const res = await sheetsFetch(
      config,
      `/values/${encodeURIComponent(`${sheet}!A:A`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: "POST",
        body: JSON.stringify({ values: appends }),
      },
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Sheets append ${sheet} failed (${res.status}): ${text}`);
    }
    appended = appends.length;
  }

  return { updated, appended };
}

function mapRequestRow(row: Record<string, unknown>, syncedAt: string): Array<string | number> {
  return [
    asId(row.id),
    asText(row.dr_number),
    asText(row.direction),
    asText(row.status),
    asText(row.truck_plate),
    asText(row.transport_note),
    asId(row.requester_id),
    asText(row.requester_name),
    asIso(row.created_at),
    cell(asIsoOrNull(row.occurred_at)),
    cell(row.actual_truck_plate == null ? null : asText(row.actual_truck_plate)),
    cell(row.signatory == null ? null : asText(row.signatory)),
    cell(row.operator_id == null ? null : asId(row.operator_id)),
    cell(row.operator_name == null ? null : asText(row.operator_name)),
    cell(asIsoOrNull(row.completed_at)),
    cell(row.discrepancy_note == null ? null : asText(row.discrepancy_note)),
    cell(row.resolution_note == null ? null : asText(row.resolution_note)),
    syncedAt,
  ];
}

function mapLineRow(row: Record<string, unknown>, syncedAt: string): Array<string | number> {
  return [
    asId(row.id),
    asId(row.request_id),
    asText(row.dr_number),
    asText(row.mold_number),
    Number(row.quantity ?? 1),
    syncedAt,
  ];
}

function mapEventRow(row: Record<string, unknown>, syncedAt: string): Array<string | number> {
  return [
    asId(row.id),
    asId(row.request_id),
    asText(row.dr_number),
    asId(row.actor_id),
    asText(row.actor_name),
    asText(row.event_type),
    asText(row.note),
    asIso(row.created_at),
    syncedAt,
  ];
}

function mapMovementRow(row: Record<string, unknown>, syncedAt: string): Array<string | number> {
  return [
    asId(row.id),
    cell(row.request_id == null ? null : asId(row.request_id)),
    cell(row.dr_number == null ? null : asText(row.dr_number)),
    asText(row.mold_number),
    asText(row.direction),
    asIso(row.occurred_at),
    asText(row.truck_plate),
    asIso(row.created_at),
    syncedAt,
  ];
}

async function loadRequestBundle(requestId: number) {
  const requests = await sql(
    `select r.id,
            r.dr_number,
            r.direction,
            r.status,
            r.truck_plate,
            r.transport_note,
            r.requester_id,
            u.username as requester_name,
            r.created_at,
            r.occurred_at,
            r.actual_truck_plate,
            r.signatory,
            r.operator_id,
            op.username as operator_name,
            r.completed_at,
            r.discrepancy_note,
            r.resolution_note
     from delivery_requests r
     join users u on u.id = r.requester_id
     left join users op on op.id = r.operator_id
     where r.id = $1`,
    [requestId],
  );
  if (!requests[0]) return null;

  const lines = await sql(
    `select l.id, l.request_id, r.dr_number, l.mold_number, l.quantity
     from delivery_request_lines l
     join delivery_requests r on r.id = l.request_id
     where l.request_id = $1
     order by l.id`,
    [requestId],
  );
  const events = await sql(
    `select e.id, e.request_id, r.dr_number, e.actor_id, u.username as actor_name,
            e.event_type, e.note, e.created_at
     from delivery_request_events e
     join delivery_requests r on r.id = e.request_id
     join users u on u.id = e.actor_id
     where e.request_id = $1
     order by e.id`,
    [requestId],
  );
  const movements = await sql(
    `select m.id, m.request_id, r.dr_number, m.mold_number, m.direction,
            m.occurred_at, m.truck_plate, m.created_at
     from movements m
     left join delivery_requests r on r.id = m.request_id
     where m.request_id = $1
     order by m.id`,
    [requestId],
  );

  return { request: requests[0], lines, events, movements };
}

export type SheetsSyncResult = {
  requestId?: number;
  delivery_requests: { updated: number; appended: number };
  delivery_request_lines: { updated: number; appended: number };
  delivery_request_events: { updated: number; appended: number };
  movements: { updated: number; appended: number };
};

export async function syncDeliveryRequest(requestId: number): Promise<SheetsSyncResult | null> {
  const config = getSheetsConfig();
  if (!config) return null;

  const bundle = await loadRequestBundle(requestId);
  if (!bundle) return null;

  const syncedAt = nowIso();
  const delivery_requests = await upsertRows(config, "delivery_requests", [
    mapRequestRow(bundle.request, syncedAt),
  ]);
  const delivery_request_lines = await upsertRows(
    config,
    "delivery_request_lines",
    bundle.lines.map((row) => mapLineRow(row, syncedAt)),
  );
  const delivery_request_events = await upsertRows(
    config,
    "delivery_request_events",
    bundle.events.map((row) => mapEventRow(row, syncedAt)),
  );
  const movements = await upsertRows(
    config,
    "movements",
    bundle.movements.map((row) => mapMovementRow(row, syncedAt)),
  );

  return {
    requestId,
    delivery_requests,
    delivery_request_lines,
    delivery_request_events,
    movements,
  };
}

export async function syncAllDeliveryRequests(): Promise<{
  configured: boolean;
  synced: number;
  failed: number;
  errors: string[];
}> {
  const config = getSheetsConfig();
  if (!config) {
    return { configured: false, synced: 0, failed: 0, errors: ["Sheets backup not configured"] };
  }

  const ids = await sql<{ id: unknown }>(
    `select id from delivery_requests order by id`,
  );
  let synced = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const row of ids) {
    const id = asId(row.id);
    try {
      await syncDeliveryRequest(id);
      synced += 1;
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`request ${id}: ${message}`);
      console.error("[sheets-backup] sync failed", id, error);
    }
  }

  return { configured: true, synced, failed, errors: errors.slice(0, 20) };
}

/** Fire-and-forget backup; never throws into request handlers. */
export function scheduleSheetsBackup(requestId: number): void {
  if (!isSheetsBackupConfigured()) return;
  void syncDeliveryRequest(requestId).catch((error) => {
    console.error("[sheets-backup] sync failed", requestId, error);
  });
}
