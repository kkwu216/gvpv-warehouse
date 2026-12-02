import { isActor, requireApiActor } from "@/lib/actor";
import { appErrorResponse, isJsonBody, readJson } from "@/lib/http";
import { createRequest, listRequests, type Direction, type DrStatus } from "@/lib/requests";

function parseStatus(value: string | null): DrStatus | undefined {
  if (value === "pending" || value === "discrepancy" || value === "completed") return value;
  return undefined;
}

export async function GET(request: Request) {
  const actor = await requireApiActor(request);
  if (!isActor(actor)) return actor;
  const status = parseStatus(new URL(request.url).searchParams.get("status"));
  const rows = await listRequests(status);
  return Response.json(rows, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const actor = await requireApiActor(request, ["main"]);
  if (!isActor(actor)) return actor;
  const body = await readJson(request);
  if (!isJsonBody(body)) return body;
  const molds = Array.isArray(body.molds) ? body.molds.map((mold) => String(mold)) : [];
  const direction = body.direction;
  if (direction !== "in" && direction !== "out") {
    return Response.json({ error: "ERR_INVALID_DIRECTION" }, { status: 400 });
  }
  try {
    const created = await createRequest({
      actorId: actor.id,
      direction: direction as Direction,
      truckPlate: String(body.truck_plate ?? ""),
      transportNote: String(body.transport_note ?? ""),
      molds,
    });
    return Response.json(created, { status: 201 });
  } catch (error) {
    const response = appErrorResponse(error);
    if (response) return response;
    throw error;
  }
}
