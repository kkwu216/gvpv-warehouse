import { cookies } from "next/headers";
import { getSessionFromRequest, SESSION_COOKIE, verifySession } from "./auth";
import type { Role } from "./roles";
import { findUserById } from "./users";

export type Actor = {
  id: number;
  username: string;
  role: Role;
};

async function actorFromToken(token: string | undefined): Promise<Actor | null> {
  if (!token) return null;
  const session = await verifySession(token);
  if (!session) return null;
  const user = await findUserById(session.uid);
  if (!user || !user.active) return null;
  return { id: user.id, username: user.username, role: user.role };
}

export async function getActor(request: Request): Promise<Actor | null> {
  const session = await getSessionFromRequest(request);
  if (!session) return null;
  const user = await findUserById(session.uid);
  if (!user || !user.active) return null;
  return { id: user.id, username: user.username, role: user.role };
}

export async function getActorFromCookies(): Promise<Actor | null> {
  const jar = await cookies();
  return actorFromToken(jar.get(SESSION_COOKIE)?.value);
}

export async function requireApiActor(
  request: Request,
  roles?: Role[],
): Promise<Actor | Response> {
  const actor = await getActor(request);
  if (!actor) {
    return Response.json({ error: "ERR_UNAUTHORIZED" }, { status: 401 });
  }
  if (roles && !roles.includes(actor.role)) {
    return Response.json({ error: "ERR_FORBIDDEN" }, { status: 403 });
  }
  return actor;
}

export function isActor(value: Actor | Response): value is Actor {
  return !(value instanceof Response);
}
