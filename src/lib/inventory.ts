import { asId, asIdOrNull, asIso, asText } from "./coerce";
import { sql } from "./db";

export type Movement = {
  id: number;
  mold_number: string;
  direction: "in" | "out";
  occurred_at: string;
  truck_plate: string;
  created_at: string;
  request_id: number | null;
  dr_number: string | null;
};

export type MoldStatus = {
  mold_number: string;
  direction: "in" | "out";
  occurred_at: string;
};

const MOVEMENT_SELECT = `
  select m.id,
         m.mold_number,
         m.direction,
         m.occurred_at,
         m.truck_plate,
         m.created_at,
         m.request_id,
         r.dr_number
  from movements m
  left join delivery_requests r on r.id = m.request_id
`;

function mapMovement(row: Record<string, unknown>): Movement {
  const direction = row.direction === "out" ? "out" : "in";
  return {
    id: asId(row.id),
    mold_number: asText(row.mold_number),
    direction,
    occurred_at: asIso(row.occurred_at),
    truck_plate: asText(row.truck_plate),
    created_at: asIso(row.created_at),
    request_id: asIdOrNull(row.request_id),
    dr_number: row.dr_number == null ? null : asText(row.dr_number),
  };
}

/** Latest movement per mold (determines in-warehouse state). */
export async function getLatestByMold(): Promise<Map<string, MoldStatus>> {
  const rows = await sql<MoldStatus>(`
    select distinct on (mold_number)
      mold_number,
      direction,
      occurred_at
    from movements
    order by mold_number, occurred_at desc, id desc
  `);
  const map = new Map<string, MoldStatus>();
  for (const row of rows) {
    map.set(row.mold_number.trim().toUpperCase(), row);
  }
  return map;
}

export async function getInStockCount(): Promise<number> {
  const latest = await getLatestByMold();
  let count = 0;
  for (const row of latest.values()) {
    if (row.direction === "in") count += 1;
  }
  return count;
}

export type InStockMold = {
  mold_number: string;
  occurred_at: string;
  request_id: number | null;
  dr_number: string | null;
};

export type InStockFilters = {
  mold?: string;
  from?: string;
  to?: string;
  limit?: number;
};

/** Molds whose latest movement is inbound, with the DR that put them in stock. */
export async function listInStockMolds(filters: InStockFilters = {}): Promise<InStockMold[]> {
  const conditions = ["s.direction = 'in'"];
  const params: unknown[] = [];
  let i = 1;

  if (filters.mold?.trim()) {
    conditions.push(`upper(s.mold_number) like $${i++}`);
    params.push(`%${filters.mold.trim().toUpperCase()}%`);
  }
  if (filters.from) {
    conditions.push(`s.occurred_at >= $${i++}::timestamptz`);
    params.push(filters.from);
  }
  if (filters.to) {
    conditions.push(`s.occurred_at <= $${i++}::timestamptz`);
    params.push(filters.to);
  }

  const limitSql = filters.limit ? `limit $${i}` : "";
  if (filters.limit) params.push(filters.limit);

  const rows = await sql(
    `
    select s.mold_number,
           s.occurred_at,
           s.request_id,
           r.dr_number
    from (
      select distinct on (upper(mold_number))
        mold_number,
        direction,
        occurred_at,
        request_id
      from movements
      order by upper(mold_number), occurred_at desc, id desc
    ) s
    left join delivery_requests r on r.id = s.request_id
    where ${conditions.join(" and ")}
    order by upper(s.mold_number)
    ${limitSql}
  `,
    params,
  );
  return rows.map((row) => ({
    mold_number: asText(row.mold_number),
    occurred_at: asIso(row.occurred_at),
    request_id: asIdOrNull(row.request_id),
    dr_number: row.dr_number == null ? null : asText(row.dr_number),
  }));
}

export async function getRecentMovements(limit = 20): Promise<Movement[]> {
  const rows = await sql(
    `${MOVEMENT_SELECT}
     order by m.occurred_at desc, m.id desc
     limit $1`,
    [limit],
  );
  return rows.map((row) => mapMovement(row));
}

export type MovementFilters = {
  direction?: "in" | "out" | "";
  mold?: string;
  from?: string;
  to?: string;
  limit?: number;
  forExport?: boolean;
};

export async function listMovements(filters: MovementFilters): Promise<Movement[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (filters.direction === "in" || filters.direction === "out") {
    conditions.push(`m.direction = $${i++}`);
    params.push(filters.direction);
  }
  if (filters.mold?.trim()) {
    conditions.push(`upper(m.mold_number) like $${i++}`);
    params.push(`%${filters.mold.trim().toUpperCase()}%`);
  }
  if (filters.from) {
    conditions.push(`m.occurred_at >= $${i++}::timestamptz`);
    params.push(filters.from);
  }
  if (filters.to) {
    conditions.push(`m.occurred_at <= $${i++}::timestamptz`);
    params.push(filters.to);
  }

  const where = conditions.length ? `where ${conditions.join(" and ")}` : "";
  const hardCap = filters.forExport ? 5000 : 500;
  const limit = Math.min(filters.limit ?? 100, hardCap);
  params.push(limit);

  const rows = await sql(
    `${MOVEMENT_SELECT}
     ${where}
     order by m.occurred_at desc, m.id desc
     limit $${i}`,
    params,
  );
  return rows.map((row) => mapMovement(row));
}
