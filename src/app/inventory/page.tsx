import { InStockList } from "@/components/InStockList";
import { getActorFromCookies } from "@/lib/actor";
import { listInStockMolds } from "@/lib/inventory";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const actor = await getActorFromCookies();
  if (!actor) redirect("/api/auth/logout");
  const molds = await listInStockMolds();
  return <InStockList molds={molds} />;
}
