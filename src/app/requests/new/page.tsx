import { RequestForm } from "@/components/RequestForm";
import { getActorFromCookies } from "@/lib/actor";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function NewRequestPage() {
  const actor = await getActorFromCookies();
  if (!actor) redirect("/api/auth/logout");
  if (actor.role !== "main") redirect("/requests");
  return <RequestForm />;
}
