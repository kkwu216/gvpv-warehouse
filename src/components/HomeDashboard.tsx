"use client";

import type { Movement } from "@/lib/inventory";
import type { Role } from "@/lib/roles";
import Link from "next/link";
import { MovementRow } from "./MovementRow";
import { useLocale } from "./LocaleProvider";

export function HomeDashboard({
  inStock,
  recent,
  role,
  discrepancyCount,
  pendingCount,
}: {
  inStock: number;
  recent: Movement[];
  role: Role | null;
  discrepancyCount: number;
  pendingCount: number;
}) {
  const { t } = useLocale();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{t("liveInventory")}</h1>
      {role === "main" ? (
        <Link
          href="/requests?status=discrepancy"
          className={`block rounded-2xl px-5 py-4 font-medium ${
            discrepancyCount > 0
              ? "bg-red-50 text-red-800 ring-1 ring-red-200"
              : "bg-white text-slate-600 ring-1 ring-slate-200"
          }`}
        >
          {t("openDiscrepancies")}：{discrepancyCount}
        </Link>
      ) : null}
      {role === "external" ? (
        <Link
          href="/requests?status=pending"
          className={`block rounded-2xl px-5 py-4 font-medium ${
            pendingCount > 0
              ? "bg-sky-50 text-sky-900 ring-1 ring-sky-200"
              : "bg-white text-slate-600 ring-1 ring-slate-200"
          }`}
        >
          {t("pendingForYou")}：{pendingCount}
        </Link>
      ) : null}

      <Link
        href="/inventory"
        className="block rounded-2xl bg-sky-600 px-6 py-8 text-center text-white shadow-lg"
      >
        <p className="text-sm font-medium text-sky-100">{t("inStockCount")}</p>
        <p className="mt-2 text-6xl font-bold tabular-nums">{inStock}</p>
        <p className="mt-2 text-sm text-sky-100">{t("stockRuleHint")}</p>
      </Link>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-slate-800">{t("recentActivity")}</h2>
        {recent.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-500">
            {t("noRecords")}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {recent.map((m) => (
              <MovementRow key={m.id} m={m} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}