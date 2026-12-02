export function asIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value ?? ""));
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

export function asIsoOrNull(value: unknown): string | null {
  if (value == null || value === "") return null;
  const iso = asIso(value);
  return iso || null;
}

export function asId(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(n)) throw new Error("Invalid id");
  return n;
}

export function asIdOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  return asId(value);
}

export function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

export function asText(value: unknown): string {
  return value == null ? "" : String(value);
}
