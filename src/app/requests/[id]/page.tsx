import { RequestDetail } from "@/components/RequestDetail";
import { getActorFromCookies } from "@/lib/actor";
import { parseId } from "@/lib/http";
import { getRequest } from "@/lib/requests";
import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function RequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await getActorFromCookies();
  if (!actor) redirect("/api/auth/logout");
  const { id: raw } = await params;
  const id = parseId(raw);
  if (!id) notFound();
  const request = await getRequest(id);
  if (!request) notFound();
  return <RequestDetail request={request} role={actor.role} />;
}
