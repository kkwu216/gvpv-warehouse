import { isActor, requireApiActor } from "@/lib/actor";
import { appErrorResponse, parseId } from "@/lib/http";
import { recordPrint } from "@/lib/requests";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const actor = await requireApiActor(request);
  if (!isActor(actor)) return actor;
  const { id: raw } = await context.params;
  const id = parseId(raw);
  if (!id) return Response.json({ error: "ERR_NOT_FOUND" }, { status: 404 });
  try {
    await recordPrint(actor.id, id);
    return Response.json({ ok: true });
  } catch (error) {
    const response = appErrorResponse(error);
    if (response) return response;
    throw error;
  }
}
