import { isActor, requireApiActor } from "@/lib/actor";
import { appErrorResponse, isJsonBody, parseId, readJson } from "@/lib/http";
import { recordDiscrepancy } from "@/lib/requests";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const actor = await requireApiActor(request, ["external"]);
  if (!isActor(actor)) return actor;
  const { id: raw } = await context.params;
  const id = parseId(raw);
  if (!id) return Response.json({ error: "ERR_NOT_FOUND" }, { status: 404 });
  const body = await readJson(request);
  if (!isJsonBody(body)) return body;
  try {
    await recordDiscrepancy(actor.id, id, String(body.note ?? ""));
    return Response.json({ ok: true });
  } catch (error) {
    const response = appErrorResponse(error);
    if (response) return response;
    throw error;
  }
}
