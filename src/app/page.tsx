import { HomeDashboard } from "@/components/HomeDashboard";
import { getActorFromCookies } from "@/lib/actor";
import { getInStockCount, getRecentMovements } from "@/lib/inventory";
import { countByStatus } from "@/lib/requests";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const actor = await getActorFromCookies();
  if (!actor) redirect("/api/auth/logout");
  const [inStock, recent, discrepancyCount, pendingCount] = await Promise.all([
    getInStockCount(),
    getRecentMovements(15),
    actor.role === "main" ? countByStatus("discrepancy") : Promise.resolve(0),
    actor.role === "external" ? countByStatus("pending") : Promise.resolve(0),
  ]);
  return (
    <HomeDashboard
      inStock={inStock}
      recent={recent}
      role={actor.role}
      discrepancyCount={discrepancyCount}
      pendingCount={pendingCount}
    />
  );
}
