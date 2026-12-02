import { isActor, requireApiActor } from "@/lib/actor";
import { parseId } from "@/lib/http";
import { getRequest } from "@/lib/requests";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const actor = await requireApiActor(request);
  if (!isActor(actor)) return actor;
  const { id: raw } = await context.params;
  const id = parseId(raw);
  if (!id) return Response.json({ error: "ERR_NOT_FOUND" }, { status: 404 });
  const row = await getRequest(id);
  if (!row) return Response.json({ error: "ERR_NOT_FOUND" }, { status: 404 });
  return Response.json(row, { headers: { "cache-control": "no-store" } });
}
