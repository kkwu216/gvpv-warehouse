import { InStockList } from "@/components/InStockList";
import { getActorFromCookies } from "@/lib/actor";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const actor = await getActorFromCookies();
  if (!actor) redirect("/api/auth/logout");
  return <InStockList />;
}
