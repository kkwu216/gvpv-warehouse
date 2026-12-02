"use client";

import { formatDt } from "@/lib/labels";
import type { DeliveryRequest } from "@/lib/requests";
import Link from "next/link";
import { useState } from "react";
import { useLocale } from "./LocaleProvider";

export function PrintSlip({ request }: { request: DeliveryRequest }) {
  const { t, locale } = useLocale();
  const [printing, setPrinting] = useState(false);
  const title = request.direction === "in" ? t("slipTitleIn") : t("slipTitleOut");

  async function onPrint() {
    setPrinting(true);
    try {
      await fetch(`/api/requests/${request.id}/print`, { method: "POST" });
    } catch {
      // The paper copy can still be printed if the audit write fails.
    } finally {
      setPrinting(false);
      window.print();
    }
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex gap-2">
        <Link
          href={`/requests/${request.id}`}
          className="flex min-h-12 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white text-sm font-medium"
        >
          {t("backToRequest")}
        </Link>
        <button
          type="button"
          onClick={() => void onPrint()}
          disabled={printing}
          className="min-h-12 flex-1 rounded-xl bg-slate-900 text-sm font-semibold text-white disabled:opacity-60"
        >
          {t("printAction")}
        </button>
      </div>
      <p className="no-print text-sm text-slate-500">{t("printHint")}</p>
      <article className="print-sheet rounded-2xl border border-slate-300 bg-white p-5 text-slate-950 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{t("appName")}</p>
        <h1 className="mt-1 text-2xl font-bold">{title}</h1>
        <p className="mt-1 font-mono text-lg font-semibold">{request.dr_number}</p>
        <dl className="mt-4 grid grid-cols-1 gap-2 text-sm">
          <div>
            <dt className="text-slate-500">{t("requester")}</dt>
            <dd>
              {request.requester_name} · {formatDt(request.created_at, locale)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">{t("directionLabel")}</dt>
            <dd>{request.direction === "in" ? t("movementIn") : t("movementOut")}</dd>
          </div>
          <div>
            <dt className="text-slate-500">{t("plannedPlate")}</dt>
            <dd>{request.truck_plate}</dd>
          </div>
          {request.transport_note ? (
            <div>
              <dt className="text-slate-500">{t("transportNote")}</dt>
              <dd>{request.transport_note}</dd>
            </div>
          ) : null}
        </dl>
        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border border-slate-400 px-2 py-1 text-left">#</th>
              <th className="border border-slate-400 px-2 py-1 text-left">{t("moldNumber")}</th>
              <th className="border border-slate-400 px-2 py-1 text-left">{t("qtyLabel")}</th>
            </tr>
          </thead>
          <tbody>
            {request.lines.map((line, index) => (
              <tr key={line.id}>
                <td className="border border-slate-400 px-2 py-1">{index + 1}</td>
                <td className="border border-slate-400 px-2 py-1 font-semibold">{line.mold_number}</td>
                <td className="border border-slate-400 px-2 py-1">{line.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {request.status === "completed" ? (
          <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-300 pt-3 text-sm">
            <div>
              <dt className="text-slate-500">{t("actualTime")}</dt>
              <dd>{request.occurred_at ? formatDt(request.occurred_at, locale) : ""}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{t("actualPlate")}</dt>
              <dd>{request.actual_truck_plate}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{t("signatory")}</dt>
              <dd>{request.signatory}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{t("operator")}</dt>
              <dd>{request.operator_name}</dd>
            </div>
          </dl>
        ) : null}
        {request.discrepancy_note ? (
          <p className="mt-4 text-sm">
            <span className="font-medium">{t("mismatchNote")}：</span>
            {request.discrepancy_note}
          </p>
        ) : null}
        {request.resolution_note ? (
          <p className="mt-2 text-sm">
            <span className="font-medium">{t("resolutionNote")}：</span>
            {request.resolution_note}
          </p>
        ) : null}
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <p className="text-sm font-medium">{t("signMain")}</p>
            <div className="mt-8 border-b border-slate-800" />
            <p className="mt-3 text-sm">
              {t("signDate")} ____________
            </p>
          </div>
          <div>
            <p className="text-sm font-medium">{t("signExternal")}</p>
            <div className="mt-8 border-b border-slate-800" />
            <p className="mt-3 text-sm">
              {t("signDate")} ____________
            </p>
          </div>
        </div>
        <p className="mt-8 text-xs leading-5 text-slate-600">{t("slipFooter")}</p>
      </article>
    </div>
  );
}
