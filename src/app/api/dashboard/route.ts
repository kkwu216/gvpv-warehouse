import { isActor, requireApiActor } from "@/lib/actor";
import { getInStockCount, getRecentMovements } from "@/lib/inventory";

export async function GET(request: Request) {
  const actor = await requireApiActor(request);
  if (!isActor(actor)) return actor;
  const [inStock, recent] = await Promise.all([getInStockCount(), getRecentMovements(15)]);
  return Response.json(
    { inStock, recent },
    { headers: { "cache-control": "no-store" } },
  );
}
