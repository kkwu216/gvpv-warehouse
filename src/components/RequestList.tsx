"use client";

import type { MessageKey } from "@/i18n/messages";
import { formatDt } from "@/lib/labels";
import type { DrStatus, RequestSummary } from "@/lib/requests";
import Link from "next/link";
import { useLocale } from "./LocaleProvider";

function statusKey(status: DrStatus): MessageKey {
  if (status === "discrepancy") return "statusDiscrepancy";
  if (status === "completed") return "statusCompleted";
  return "statusPending";
}

function statusClass(status: DrStatus) {
  if (status === "discrepancy") return "bg-red-100 text-red-800";
  if (status === "completed") return "bg-emerald-100 text-emerald-800";
  return "bg-sky-100 text-sky-800";
}

export function RequestList({
  items,
  status,
  canCreate,
}: {
  items: RequestSummary[];
  status: "" | DrStatus;
  canCreate: boolean;
}) {
  const { t, locale } = useLocale();
  const filters: { href: string; key: MessageKey; value: "" | DrStatus }[] = [
    { href: "/requests", key: "filterAll", value: "" },
    { href: "/requests?status=pending", key: "statusPending", value: "pending" },
    { href: "/requests?status=discrepancy", key: "statusDiscrepancy", value: "discrepancy" },
    { href: "/requests?status=completed", key: "statusCompleted", value: "completed" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">{t("requestsTitle")}</h1>
        {canCreate ? (
          <Link
            href="/requests/new"
            className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white"
          >
            {t("navNewRequest")}
          </Link>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {filters.map((filter) => {
          const active = filter.value === status;
          return (
            <Link
              key={filter.href}
              href={filter.href}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                active ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
              }`}
            >
              {t(filter.key)}
            </Link>
          );
        })}
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-500">
          {t("noRequests")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/requests/${item.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-bold tracking-wide text-slate-900">{item.dr_number}</p>
                  <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${statusClass(item.status)}`}>
                    {t(statusKey(item.status))}
                  </span>
                </div>
                <p className="mt-2 text-sm font-medium text-slate-800">
                  {item.direction === "in" ? t("movementIn") : t("movementOut")}
                  {" · "}
                  {item.molds}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {item.requester_name} · {formatDt(item.created_at, locale)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
