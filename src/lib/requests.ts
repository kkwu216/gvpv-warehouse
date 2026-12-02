import { asId, asIso, asIsoOrNull, asText } from "./coerce";
import { sql, withTransaction, type QueryFn } from "./db";
import { AppError } from "./errors";
import { scheduleSheetsBackup } from "./sheets-backup";

export type Direction = "in" | "out";
export type DrStatus = "pending" | "discrepancy" | "completed";
export type DrEventType = "created" | "printed" | "discrepancy" | "resolved" | "completed";

export type RequestLine = {
  id: number;
  mold_number: string;
  quantity: number;
};

export type RequestEvent = {
  id: number;
  event_type: DrEventType;
  note: string;
  created_at: string;
  actor_name: string;
};

export type RequestSummary = {
  id: number;
  dr_number: string;
  direction: Direction;
  status: DrStatus;
  truck_plate: string;
  requester_name: string;
  created_at: string;
  line_count: number;
  molds: string;
};

export type DeliveryRequest = RequestSummary & {
  transport_note: string;
  occurred_at: string | null;
  actual_truck_plate: string | null;
  signatory: string | null;
  operator_name: string | null;
  completed_at: string | null;
  discrepancy_note: string | null;
  resolution_note: string | null;
  lines: RequestLine[];
  events: RequestEvent[];
};

const EVENT_TYPES: readonly DrEventType[] = [
  "created",
  "printed",
  "discrepancy",
  "resolved",
  "completed",
];

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function dayKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return parts.replaceAll("-", "");
}

function normalizeMolds(raw: string[]): string[] {
  const molds = raw.map((mold) => clip(mold, 40).toUpperCase()).filter(Boolean);
  if (molds.length === 0) throw new AppError("ERR_LINES_REQUIRED");
  const seen = new Set<string>();
  for (const mold of molds) {
    if (seen.has(mold)) throw new AppError("ERR_DUPLICATE_MOLD", mold);
    seen.add(mold);
  }
  return molds;
}

function asDirection(value: unknown): Direction {
  if (value === "in" || value === "out") return value;
  throw new AppError("ERR_INVALID_DIRECTION");
}

function asStatus(value: unknown): DrStatus {
  if (value === "pending" || value === "discrepancy" || value === "completed") return value;
  throw new AppError("ERR_WRONG_STATUS");
}

function asEventType(value: unknown): DrEventType {
  if (typeof value === "string" && (EVENT_TYPES as readonly string[]).includes(value)) {
    return value as DrEventType;
  }
  return "created";
}

async function lockMolds(query: QueryFn, molds: string[]) {
  for (const mold of [...molds].sort()) {
    await query(`select pg_advisory_xact_lock(hashtext($1)::bigint)`, [mold]);
  }
}

async function stockDirections(
  query: QueryFn,
  molds: string[],
): Promise<Map<string, Direction>> {
  const rows = await query<{ mold_number: string; direction: Direction }>(
    `select distinct on (upper(mold_number))
       upper(mold_number) as mold_number,
       direction
     from movements
     where upper(mold_number) = any($1::text[])
     order by upper(mold_number), occurred_at desc, id desc`,
    [molds],
  );
  const map = new Map<string, Direction>();
  for (const row of rows) map.set(row.mold_number, row.direction);
  return map;
}

function assertStock(direction: Direction, molds: string[], stock: Map<string, Direction>) {
  for (const mold of molds) {
    const inStock = stock.get(mold) === "in";
    if (direction === "in" && inStock) throw new AppError("ERR_ALREADY_IN_STOCK", mold);
    if (direction === "out" && !inStock) throw new AppError("ERR_NOT_IN_STOCK", mold);
  }
}

async function assertNoOpenConflict(query: QueryFn, molds: string[], exceptId?: number) {
  const rows = await query<{ mold_number: string }>(
    `select upper(l.mold_number) as mold_number
     from delivery_request_lines l
     join delivery_requests r on r.id = l.request_id
     where r.status in ('pending', 'discrepancy')
       and upper(l.mold_number) = any($1::text[])
       and ($2::bigint is null or r.id <> $2::bigint)
     limit 1`,
    [molds, exceptId ?? null],
  );
  if (rows[0]) throw new AppError("ERR_MOLD_BUSY", rows[0].mold_number);
}

async function nextDrNumber(query: QueryFn): Promise<string> {
  const day = dayKey();
  await query(`select pg_advisory_xact_lock(hashtext($1)::bigint)`, [`dr-${day}`]);
  const seqRows = await query<{ n: number }>(
    `select coalesce(max(split_part(dr_number, '-', 3)::int), 0) + 1 as n
     from delivery_requests
     where dr_number like $1`,
    [`DR-${day}-%`],
  );
  const n = Number(seqRows[0]?.n ?? 1);
  return `DR-${day}-${String(n).padStart(4, "0")}`;
}

export async function createRequest(input: {
  actorId: number;
  direction: Direction;
  truckPlate: string;
  transportNote: string;
  molds: string[];
}): Promise<{ id: number; drNumber: string }> {
  const plate = clip(input.truckPlate, 32);
  if (!plate) throw new AppError("ERR_PLATE_REQUIRED");
  const direction = asDirection(input.direction);
  const molds = normalizeMolds(input.molds);
  const note = clip(input.transportNote, 500);

  const created = await withTransaction(async (query) => {
    await lockMolds(query, molds);
    assertStock(direction, molds, await stockDirections(query, molds));
    await assertNoOpenConflict(query, molds);
    const drNumber = await nextDrNumber(query);
    const inserted = await query<{ id: unknown }>(
      `insert into delivery_requests
         (dr_number, direction, status, truck_plate, transport_note, requester_id)
       values ($1, $2, 'pending', $3, $4, $5)
       returning id`,
      [drNumber, direction, plate, note, input.actorId],
    );
    const id = asId(inserted[0]?.id);
    for (const mold of molds) {
      await query(
        `insert into delivery_request_lines (request_id, mold_number, quantity)
         values ($1, $2, 1)`,
        [id, mold],
      );
    }
    await query(
      `insert into delivery_request_events (request_id, actor_id, event_type, note)
       values ($1, $2, 'created', '')`,
      [id, input.actorId],
    );
    return { id, drNumber };
  });
  scheduleSheetsBackup(created.id);
  return created;
}

export async function recordDiscrepancy(
  actorId: number,
  requestId: number,
  note: string,
): Promise<void> {
  const text = clip(note, 500);
  if (!text) throw new AppError("ERR_NOTE_REQUIRED");
  await withTransaction(async (query) => {
    const rows = await query<{ id: unknown }>(
      `update delivery_requests
       set status = 'discrepancy', discrepancy_note = $2
       where id = $1 and status = 'pending'
       returning id`,
      [requestId, text],
    );
    if (!rows[0]) throw new AppError("ERR_WRONG_STATUS");
    await query(
      `insert into delivery_request_events (request_id, actor_id, event_type, note)
       values ($1, $2, 'discrepancy', $3)`,
      [requestId, actorId, text],
    );
  });
  scheduleSheetsBackup(requestId);
}

export async function resolveDiscrepancy(
  actorId: number,
  requestId: number,
  note: string,
): Promise<void> {
  const text = clip(note, 500);
  if (!text) throw new AppError("ERR_NOTE_REQUIRED");
  await withTransaction(async (query) => {
    const rows = await query<{ id: unknown }>(
      `update delivery_requests
       set status = 'pending', resolution_note = $2
       where id = $1 and status = 'discrepancy'
       returning id`,
      [requestId, text],
    );
    if (!rows[0]) throw new AppError("ERR_WRONG_STATUS");
    await query(
      `insert into delivery_request_events (request_id, actor_id, event_type, note)
       values ($1, $2, 'resolved', $3)`,
      [requestId, actorId, text],
    );
  });
  scheduleSheetsBackup(requestId);
}

export async function completeRequest(
  actorId: number,
  requestId: number,
  input: { occurredAt: string; truckPlate: string; signatory: string },
): Promise<void> {
  const plate = clip(input.truckPlate, 32);
  const signatory = clip(input.signatory, 80);
  if (!plate) throw new AppError("ERR_PLATE_REQUIRED");
  if (!signatory) throw new AppError("ERR_SIGNATORY_REQUIRED");
  if (!input.occurredAt || Number.isNaN(Date.parse(input.occurredAt))) {
    throw new AppError("ERR_DATETIME_REQUIRED");
  }

  await withTransaction(async (query) => {
    const headers = await query<{ id: unknown; direction: Direction; status: string }>(
      `select id, direction, status
       from delivery_requests
       where id = $1
       for update`,
      [requestId],
    );
    const header = headers[0];
    if (!header) throw new AppError("ERR_NOT_FOUND");
    if (header.status !== "pending") throw new AppError("ERR_WRONG_STATUS");
    const direction = asDirection(header.direction);
    const lineRows = await query<{ mold_number: string }>(
      `select mold_number from delivery_request_lines where request_id = $1 order by id`,
      [requestId],
    );
    const molds = lineRows.map((line) => line.mold_number);
    if (molds.length === 0) throw new AppError("ERR_LINES_REQUIRED");
    await lockMolds(query, molds);
    assertStock(direction, molds, await stockDirections(query, molds));
    await assertNoOpenConflict(query, molds, requestId);
    for (const mold of molds) {
      await query(
        `insert into movements (mold_number, direction, occurred_at, truck_plate, request_id)
         values ($1, $2, $3::timestamptz, $4, $5)`,
        [mold, direction, input.occurredAt, plate, requestId],
      );
    }
    await query(
      `update delivery_requests
       set status = 'completed',
           occurred_at = $2::timestamptz,
           actual_truck_plate = $3,
           signatory = $4,
           operator_id = $5,
           completed_at = now()
       where id = $1`,
      [requestId, input.occurredAt, plate, signatory, actorId],
    );
    await query(
      `insert into delivery_request_events (request_id, actor_id, event_type, note)
       values ($1, $2, 'completed', $3)`,
      [requestId, actorId, signatory],
    );
  });
  scheduleSheetsBackup(requestId);
}

export async function recordPrint(actorId: number, requestId: number): Promise<void> {
  const rows = await sql<{ id: unknown }>(`select id from delivery_requests where id = $1`, [
    requestId,
  ]);
  if (!rows[0]) throw new AppError("ERR_NOT_FOUND");
  await sql(
    `insert into delivery_request_events (request_id, actor_id, event_type, note)
     values ($1, $2, 'printed', '')`,
    [requestId, actorId],
  );
  scheduleSheetsBackup(requestId);
}

export async function countByStatus(status: DrStatus): Promise<number> {
  const rows = await sql<{ n: number }>(
    `select count(*)::int as n from delivery_requests where status = $1`,
    [status],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function listRequests(status?: DrStatus): Promise<RequestSummary[]> {
  const rows = await sql(
    `select r.id,
            r.dr_number,
            r.direction,
            r.status,
            r.truck_plate,
            r.created_at,
            u.username as requester_name,
            count(l.id)::int as line_count,
            coalesce(string_agg(l.mold_number, ', ' order by l.id), '') as molds
     from delivery_requests r
     join users u on u.id = r.requester_id
     left join delivery_request_lines l on l.request_id = r.id
     where ($1::text is null or r.status = $1)
     group by r.id, u.username
     order by r.created_at desc, r.id desc
     limit 200`,
    [status ?? null],
  );
  return rows.map((row) => ({
    id: asId(row.id),
    dr_number: asText(row.dr_number),
    direction: asDirection(row.direction),
    status: asStatus(row.status),
    truck_plate: asText(row.truck_plate),
    requester_name: asText(row.requester_name),
    created_at: asIso(row.created_at),
    line_count: Number(row.line_count ?? 0),
    molds: asText(row.molds),
  }));
}

export async function getRequest(id: number): Promise<DeliveryRequest | null> {
  const rows = await sql(
    `select r.id,
            r.dr_number,
            r.direction,
            r.status,
            r.truck_plate,
            r.transport_note,
            r.created_at,
            r.occurred_at,
            r.actual_truck_plate,
            r.signatory,
            r.completed_at,
            r.discrepancy_note,
            r.resolution_note,
            u.username as requester_name,
            op.username as operator_name
     from delivery_requests r
     join users u on u.id = r.requester_id
     left join users op on op.id = r.operator_id
     where r.id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  const lines = await sql(
    `select id, mold_number, quantity
     from delivery_request_lines
     where request_id = $1
     order by id`,
    [id],
  );
  const events = await sql(
    `select e.id, e.event_type, e.note, e.created_at, u.username as actor_name
     from delivery_request_events e
     join users u on u.id = e.actor_id
     where e.request_id = $1
     order by e.created_at asc, e.id asc`,
    [id],
  );
  const mappedLines = lines.map((line) => ({
    id: asId(line.id),
    mold_number: asText(line.mold_number),
    quantity: Number(line.quantity ?? 1),
  }));
  return {
    id: asId(row.id),
    dr_number: asText(row.dr_number),
    direction: asDirection(row.direction),
    status: asStatus(row.status),
    truck_plate: asText(row.truck_plate),
    requester_name: asText(row.requester_name),
    created_at: asIso(row.created_at),
    line_count: mappedLines.length,
    molds: mappedLines.map((line) => line.mold_number).join(", "),
    transport_note: asText(row.transport_note),
    occurred_at: asIsoOrNull(row.occurred_at),
    actual_truck_plate: row.actual_truck_plate == null ? null : asText(row.actual_truck_plate),
    signatory: row.signatory == null ? null : asText(row.signatory),
    operator_name: row.operator_name == null ? null : asText(row.operator_name),
    completed_at: asIsoOrNull(row.completed_at),
    discrepancy_note: row.discrepancy_note == null ? null : asText(row.discrepancy_note),
    resolution_note: row.resolution_note == null ? null : asText(row.resolution_note),
    lines: mappedLines,
    events: events.map((event) => ({
      id: asId(event.id),
      event_type: asEventType(event.event_type),
      note: asText(event.note),
      created_at: asIso(event.created_at),
      actor_name: asText(event.actor_name),
    })),
  };
}
