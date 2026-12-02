import { compare, hash } from "bcryptjs";
import { asBool, asId, asIso, asText } from "./coerce";
import { sql } from "./db";
import { AppError } from "./errors";
import type { SessionPayload } from "./auth";
import { isRole, type Role } from "./roles";

export type DbUser = {
  id: number;
  username: string;
  password_hash: string;
  role: Role;
  active: boolean;
};

export type PublicUser = {
  id: number;
  username: string;
  role: Role;
  active: boolean;
  created_at: string;
};

const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,32}$/;

function mapUser(row: Record<string, unknown>): DbUser {
  const role = row.role;
  if (!isRole(role)) throw new AppError("ERR_INVALID_ROLE");
  return {
    id: asId(row.id),
    username: asText(row.username),
    password_hash: asText(row.password_hash),
    role,
    active: asBool(row.active),
  };
}

export async function findUserByUsername(username: string): Promise<DbUser | null> {
  const rows = await sql(
    `select id, username, password_hash, role, active
     from users where lower(username) = lower($1) limit 1`,
    [username.trim()],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function findUserById(id: number): Promise<DbUser | null> {
  const rows = await sql(
    `select id, username, password_hash, role, active from users where id = $1 limit 1`,
    [id],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function verifyLogin(
  username: string,
  password: string,
): Promise<SessionPayload | null> {
  const user = await findUserByUsername(username);
  if (!user || !user.active) return null;
  const ok = await compare(password, user.password_hash);
  if (!ok) return null;
  return { uid: user.id, username: user.username, role: user.role };
}

export async function listUsers(): Promise<PublicUser[]> {
  const rows = await sql(
    `select id, username, role, active, created_at from users order by lower(username)`,
  );
  return rows.map((row) => {
    const user = mapUser({ ...row, password_hash: "" });
    return {
      id: user.id,
      username: user.username,
      role: user.role,
      active: user.active,
      created_at: asIso(row.created_at),
    };
  });
}

export async function createUser(input: {
  username: string;
  password: string;
  role: Role;
}): Promise<{ id: number }> {
  const username = input.username.trim();
  if (!USERNAME_PATTERN.test(username)) throw new AppError("ERR_USERNAME_INVALID");
  if (input.password.length < 8) throw new AppError("ERR_PASSWORD_SHORT");
  if (!isRole(input.role)) throw new AppError("ERR_INVALID_ROLE");
  const existing = await findUserByUsername(username);
  if (existing) throw new AppError("ERR_USERNAME_TAKEN");
  const passwordHash = await hash(input.password, 10);
  try {
    const rows = await sql<{ id: number }>(
      `insert into users (username, password_hash, role, active)
       values ($1, $2, $3, true)
       returning id`,
      [username, passwordHash, input.role],
    );
    return { id: asId(rows[0]?.id) };
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("ERR_USERNAME_TAKEN");
    throw error;
  }
}

export async function updateUser(
  userId: number,
  input: { role?: Role; active?: boolean; password?: string },
): Promise<void> {
  const existing = await findUserById(userId);
  if (!existing) throw new AppError("ERR_NOT_FOUND");
  const nextRole = input.role ?? existing.role;
  const nextActive = input.active ?? existing.active;
  if (!isRole(nextRole)) throw new AppError("ERR_INVALID_ROLE");

  if (existing.role === "admin" && existing.active && (nextRole !== "admin" || !nextActive)) {
    const rows = await sql<{ n: number }>(
      `select count(*)::int as n from users where role = 'admin' and active = true`,
    );
    if (Number(rows[0]?.n ?? 0) <= 1) throw new AppError("ERR_LAST_ADMIN");
  }

  let passwordHash: string | null = null;
  if (input.password != null && input.password !== "") {
    if (input.password.length < 8) throw new AppError("ERR_PASSWORD_SHORT");
    passwordHash = await hash(input.password, 10);
  }

  if (passwordHash) {
    await sql(
      `update users set role = $2, active = $3, password_hash = $4 where id = $1`,
      [userId, nextRole, nextActive, passwordHash],
    );
    return;
  }
  await sql(`update users set role = $2, active = $3 where id = $1`, [
    userId,
    nextRole,
    nextActive,
  ]);
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505"
  );
}
