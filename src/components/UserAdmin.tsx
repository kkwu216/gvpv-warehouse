"use client";

import { errorText } from "@/lib/error-text";
import { roleLabel } from "@/lib/labels";
import { ROLES, type Role } from "@/lib/roles";
import type { PublicUser } from "@/lib/users";
import { useCallback, useEffect, useState } from "react";
import { useLocale } from "./LocaleProvider";

export function UserAdmin() {
  const { t } = useLocale();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/users");
    if (!res.ok) return;
    setUsers((await res.json()) as PublicUser[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password, role }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(errorText(t, data, t("saveFailed")));
        return;
      }
      setUsername("");
      setPassword("");
      setRole("viewer");
      setNotice(t("userSaved"));
      await load();
    } catch {
      setError(t("networkError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-900">{t("userAdminTitle")}</h1>
      <p className="text-sm text-slate-500">{t("passwordHint")}</p>
      <form onSubmit={create} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-800">{t("newUser")}</h2>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-600">{t("username")}</span>
          <input
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="min-h-12 rounded-xl border border-slate-300 px-3"
            autoComplete="off"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-600">{t("password")}</span>
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-12 rounded-xl border border-slate-300 px-3"
            autoComplete="new-password"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-600">{t("role")}</span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
          >
            {ROLES.map((item) => (
              <option key={item} value={item}>
                {roleLabel(item, t)}
              </option>
            ))}
          </select>
        </label>
        {error ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? <p className="text-sm text-emerald-700">{notice}</p> : null}
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 w-full rounded-xl bg-sky-600 font-semibold text-white disabled:opacity-60"
        >
          {saving ? t("saving") : t("createUser")}
        </button>
      </form>
      <ul className="flex flex-col gap-3">
        {users.map((user) => (
          <UserCard key={user.id} user={user} onSaved={load} />
        ))}
      </ul>
    </div>
  );
}

function UserCard({ user, onSaved }: { user: PublicUser; onSaved: () => Promise<void> }) {
  const { t } = useLocale();
  const [role, setRole] = useState<Role>(user.role);
  const [active, setActive] = useState(user.active);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          role,
          active,
          password: password || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(errorText(t, data, t("saveFailed")));
        return;
      }
      setPassword("");
      await onSaved();
    } catch {
      setError(t("networkError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li>
      <form onSubmit={save} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="font-semibold text-slate-900">{user.username}</p>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-600">{t("role")}</span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-3"
          >
            {ROLES.map((item) => (
              <option key={item} value={item}>
                {roleLabel(item, t)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-12 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-5 w-5"
          />
          {active ? t("active") : t("inactive")}
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-600">{t("newPassword")}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-12 rounded-xl border border-slate-300 px-3"
            autoComplete="new-password"
          />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 w-full rounded-xl bg-slate-800 font-medium text-white disabled:opacity-60"
        >
          {saving ? t("saving") : t("saveUser")}
        </button>
      </form>
    </li>
  );
}
