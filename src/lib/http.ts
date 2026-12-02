import { AppError, appErrorStatus } from "./errors";

export async function readJson(
  request: Request,
): Promise<Record<string, unknown> | Response> {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "ERR_INVALID_REQUEST" }, { status: 400 });
    }
    return body as Record<string, unknown>;
  } catch {
    return Response.json({ error: "ERR_INVALID_REQUEST" }, { status: 400 });
  }
}

export function isJsonBody(
  value: Record<string, unknown> | Response,
): value is Record<string, unknown> {
  return !(value instanceof Response);
}

export function appErrorResponse(error: unknown): Response | null {
  if (!(error instanceof AppError)) return null;
  return Response.json(
    { error: error.code, ...(error.mold ? { mold: error.mold } : {}) },
    { status: appErrorStatus(error.code) },
  );
}

export function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
