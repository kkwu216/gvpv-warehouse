import { RequestList } from "@/components/RequestList";
import { getActorFromCookies } from "@/lib/actor";
import { listRequests, type DrStatus } from "@/lib/requests";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function parseStatus(value: string | undefined): DrStatus | undefined {
  if (value === "pending" || value === "discrepancy" || value === "completed") return value;
  return undefined;
}

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const actor = await getActorFromCookies();
  if (!actor) redirect("/api/auth/logout");
  const { status } = await searchParams;
  const current = parseStatus(status);
  const items = await listRequests(current);
  return (
    <RequestList items={items} status={current ?? ""} canCreate={actor.role === "main"} />
  );
}
