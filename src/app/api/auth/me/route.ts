import { getActor } from "@/lib/actor";

export async function GET(request: Request) {
  const actor = await getActor(request);
  if (!actor) {
    return Response.json({ error: "ERR_UNAUTHORIZED" }, { status: 401 });
  }
  return Response.json(
    { username: actor.username, role: actor.role },
    { headers: { "cache-control": "private, no-store" } },
  );
}
