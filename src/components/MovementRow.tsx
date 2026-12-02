"use client";

import type { Movement } from "@/lib/inventory";
import { formatDt } from "@/lib/labels";
import Link from "next/link";
import { useLocale } from "./LocaleProvider";

export function MovementRow({ m }: { m: Movement }) {
  const { t, locale } = useLocale();
  const inbound = m.direction === "in";
  return (
    <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <span
        className={`mt-0.5 shrink-0 rounded-lg px-2.5 py-1 text-sm font-semibold ${
          inbound ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
        }`}
      >
        {inbound ? t("movementIn") : t("movementOut")}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold tracking-wide text-slate-900">{m.mold_number}</p>
        <p className="text-sm text-slate-600">{formatDt(m.occurred_at, locale)}</p>
        <p className="text-sm text-slate-500">
          {t("plateLabel")}：{m.truck_plate}
        </p>
        {m.dr_number && m.request_id ? (
          <Link href={`/requests/${m.request_id}`} className="text-sm font-medium text-sky-700">
            {m.dr_number}
          </Link>
        ) : null}
      </div>
    </li>
  );
}