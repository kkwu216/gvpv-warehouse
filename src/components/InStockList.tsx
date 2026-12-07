"use client";

import type { InStockMold } from "@/lib/inventory";
import { formatDt } from "@/lib/labels";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLocale } from "./LocaleProvider";

export function InStockList() {
  const { t, locale } = useLocale();
  const [mold, setMold] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<InStockMold[]>([]);
  const [loading, setLoading] = useState(true);
  const [searched, setSearched] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (mold.trim()) params.set("mold", mold.trim());
    if (from) params.set("from", new Date(from).toISOString());
    if (to) params.set("to", new Date(to).toISOString());
    const res = await fetch(`/api/inventory?${params}`);
    const data = (await res.json()) as InStockMold[] | { error?: string };
    setRows(Array.isArray(data) ? data : []);
    setSearched(Boolean(mold.trim() || from || to));
    setLoading(false);
  }, [mold, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  function exportExcel() {
    const params = new URLSearchParams();
    if (mold.trim()) params.set("mold", mold.trim());
    if (from) params.set("from", new Date(from).toISOString());
    if (to) params.set("to", new Date(to).toISOString());
    params.set("format", "csv");
    params.set("lang", locale);
    window.location.href = `/api/inventory?${params}`;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("stockListTitle")}</h1>
        <p className="mt-1 text-sm text-slate-500">{loading ? t("loading") : rows.length}</p>
      </div>
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <label className="flex flex-col gap-1">
          <span className="text-sm text-slate-600">{t("filterMold")}</span>
          <input
            value={mold}
            onChange={(e) => setMold(e.target.value)}
            className="min-h-12 rounded-xl border border-slate-300 px-3 uppercase"
            placeholder={t("filterMoldPlaceholder")}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-sm text-slate-600">{t("filterFrom")}</span>
            <input
              type="datetime-local"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="min-h-12 rounded-xl border border-slate-300 px-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm text-slate-600">{t("filterTo")}</span>
            <input
              type="datetime-local"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="min-h-12 rounded-xl border border-slate-300 px-2 text-sm"
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void load()}
            className="min-h-12 rounded-xl bg-slate-800 font-medium text-white"
          >
            {t("searchAgain")}
          </button>
          <button
            type="button"
            onClick={exportExcel}
            className="min-h-12 rounded-xl border border-slate-300 bg-white font-medium text-slate-800"
          >
            {t("exportCsv")}
          </button>
        </div>
      </div>
      {loading ? (
        <p className="text-center text-slate-500">{t("loading")}</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-500">
          {searched ? t("noMatches") : t("noMoldsInStock")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((item) => (
            <li
              key={item.mold_number}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <p className="text-lg font-bold tracking-wide text-slate-900">{item.mold_number}</p>
              <p className="text-sm text-slate-600">
                {t("movedInAt")} {formatDt(item.occurred_at, locale)}
              </p>
              {item.dr_number && item.request_id ? (
                <Link href={`/requests/${item.request_id}`} className="text-sm font-medium text-sky-700">
                  {item.dr_number}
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
