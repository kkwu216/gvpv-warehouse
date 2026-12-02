import { isActor, requireApiActor } from "@/lib/actor";
import { appErrorResponse, isJsonBody, parseId, readJson } from "@/lib/http";
import { isRole } from "@/lib/roles";
import { updateUser } from "@/lib/users";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const actor = await requireApiActor(request, ["admin"]);
  if (!isActor(actor)) return actor;
  const { id: raw } = await context.params;
  const id = parseId(raw);
  if (!id) return Response.json({ error: "ERR_NOT_FOUND" }, { status: 404 });
  const body = await readJson(request);
  if (!isJsonBody(body)) return body;
  if (body.role != null && !isRole(body.role)) {
    return Response.json({ error: "ERR_INVALID_ROLE" }, { status: 422 });
  }
  try {
    await updateUser(id, {
      role: isRole(body.role) ? body.role : undefined,
      active: typeof body.active === "boolean" ? body.active : undefined,
      password: body.password == null ? undefined : String(body.password),
    });
    return Response.json({ ok: true });
  } catch (error) {
    const response = appErrorResponse(error);
    if (response) return response;
    throw error;
  }
}
