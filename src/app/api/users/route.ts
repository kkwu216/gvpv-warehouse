import { isActor, requireApiActor } from "@/lib/actor";
import { appErrorResponse, isJsonBody, readJson } from "@/lib/http";
import { isRole } from "@/lib/roles";
import { createUser, listUsers } from "@/lib/users";

export async function GET(request: Request) {
  const actor = await requireApiActor(request, ["admin"]);
  if (!isActor(actor)) return actor;
  const users = await listUsers();
  return Response.json(users, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const actor = await requireApiActor(request, ["admin"]);
  if (!isActor(actor)) return actor;
  const body = await readJson(request);
  if (!isJsonBody(body)) return body;
  if (!isRole(body.role)) {
    return Response.json({ error: "ERR_INVALID_ROLE" }, { status: 422 });
  }
  try {
    const created = await createUser({
      username: String(body.username ?? ""),
      password: String(body.password ?? ""),
      role: body.role,
    });
    return Response.json(created, { status: 201 });
  } catch (error) {
    const response = appErrorResponse(error);
    if (response) return response;
    throw error;
  }
}
