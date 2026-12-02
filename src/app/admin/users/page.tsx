import { UserAdmin } from "@/components/UserAdmin";
import { getActorFromCookies } from "@/lib/actor";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const actor = await getActorFromCookies();
  if (!actor) redirect("/api/auth/logout");
  if (actor.role !== "admin") redirect("/");
  return <UserAdmin />;
}
