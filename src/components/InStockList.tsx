"use client";

import type { InStockMold } from "@/lib/inventory";
import { formatDt } from "@/lib/labels";
import Link from "next/link";
import { useLocale } from "./LocaleProvider";

export function InStockList({ molds }: { molds: InStockMold[] }) {
  const { t, locale } = useLocale();

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("stockListTitle")}</h1>
          <p className="mt-1 text-sm text-slate-500">{molds.length}</p>
        </div>
        <a
          href={`/api/inventory?format=csv&lang=${locale}`}
          className="shrink-0 rounded-xl bg-sky-600 px-4 py-3 text-sm font-medium text-white"
        >
          {t("downloadMoldList")}
        </a>
      </div>
      {molds.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-500">
          {t("noMoldsInStock")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {molds.map((mold) => (
            <li
              key={mold.mold_number}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-lg font-bold tracking-wide text-slate-900">{mold.mold_number}</p>
              <p className="text-sm text-slate-600">{formatDt(mold.occurred_at, locale)}</p>
              {mold.dr_number && mold.request_id ? (
                <Link href={`/requests/${mold.request_id}`} className="text-sm font-medium text-sky-700">
                  {mold.dr_number}
                </Link>
              ) : (
                <p className="text-sm text-slate-400">{t("drNumber")} —</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
