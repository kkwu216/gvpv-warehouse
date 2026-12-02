"use client";

import type { MessageKey } from "@/i18n/messages";
import { errorText } from "@/lib/error-text";
import { formatDt } from "@/lib/labels";
import type { DeliveryRequest, DrEventType, DrStatus } from "@/lib/requests";
import type { Role } from "@/lib/roles";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale } from "./LocaleProvider";

function defaultLocalDateTime() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function statusKey(status: DrStatus): MessageKey {
  if (status === "discrepancy") return "statusDiscrepancy";
  if (status === "completed") return "statusCompleted";
  return "statusPending";
}

function eventKey(type: DrEventType): MessageKey {
  if (type === "printed") return "eventPrinted";
  if (type === "discrepancy") return "eventDiscrepancy";
  if (type === "resolved") return "eventResolved";
  if (type === "completed") return "eventCompleted";
  return "eventCreated";
}

export function RequestDetail({
  request,
  role,
}: {
  request: DeliveryRequest;
  role: Role;
}) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "mismatch" | "match">("idle");
  const [note, setNote] = useState("");
  const [occurredAt, setOccurredAt] = useState(defaultLocalDateTime);
  const [truckPlate, setTruckPlate] = useState(request.actual_truck_plate || request.truck_plate);
  const [signatory, setSignatory] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function post(url: string, body: Record<string, unknown>) {
    setError("");
    setSaving(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; mold?: string } | null;
      if (!res.ok) {
        setError(errorText(t, data, t("saveFailed")));
        return;
      }
      setMode("idle");
      setNote("");
      router.refresh();
    } catch {
      setError(t("networkError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{t("requestDetail")}</p>
          <h1 className="text-xl font-bold tracking-wide text-slate-900">{request.dr_number}</h1>
        </div>
        <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
          {t(statusKey(request.status))}
        </span>
      </div>

      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
        <p>
          <span className="text-slate-500">{t("directionLabel")}：</span>
          {request.direction === "in" ? t("movementIn") : t("movementOut")}
        </p>
        <p>
          <span className="text-slate-500">{t("requester")}：</span>
          {request.requester_name} · {formatDt(request.created_at, locale)}
        </p>
        <p>
          <span className="text-slate-500">{t("plannedPlate")}：</span>
          {request.truck_plate}
        </p>
        {request.transport_note ? (
          <p>
            <span className="text-slate-500">{t("transportNote")}：</span>
            {request.transport_note}
          </p>
        ) : null}
        {request.discrepancy_note ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-red-800">
            {t("mismatchNote")}：{request.discrepancy_note}
          </p>
        ) : null}
        {request.resolution_note ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-950">
            {t("resolutionNote")}：{request.resolution_note}
          </p>
        ) : null}
        {request.status === "completed" ? (
          <div className="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-950">
            <p>
              {t("actualTime")}：{request.occurred_at ? formatDt(request.occurred_at, locale) : ""}
            </p>
            <p>
              {t("actualPlate")}：{request.actual_truck_plate}
            </p>
            <p>
              {t("signatory")}：{request.signatory}
            </p>
            <p>
              {t("operator")}：{request.operator_name}
            </p>
          </div>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2 font-medium">{t("moldNumber")}</th>
              <th className="px-4 py-2 font-medium">{t("qtyLabel")}</th>
            </tr>
          </thead>
          <tbody>
            {request.lines.map((line) => (
              <tr key={line.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-semibold tracking-wide">{line.mold_number}</td>
                <td className="px-4 py-3">{line.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Link
        href={`/requests/${request.id}/print`}
        className="flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"
      >
        {t("printSlip")}
      </Link>

      {role === "external" && request.status === "pending" ? (
        <section className="space-y-3">
          {mode === "idle" ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMode("match")}
                className="min-h-14 rounded-xl bg-emerald-600 font-semibold text-white"
              >
                {t("matchGoods")}
              </button>
              <button
                type="button"
                onClick={() => setMode("mismatch")}
                className="min-h-14 rounded-xl bg-red-600 font-semibold text-white"
              >
                {t("mismatchGoods")}
              </button>
            </div>
          ) : null}
          {mode === "mismatch" ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void post(`/api/requests/${request.id}/discrepancy`, { note });
              }}
            >
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-slate-700">{t("mismatchNote")}</span>
                <textarea
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="min-h-24 rounded-xl border border-slate-300 px-4 py-3"
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="min-h-12 w-full rounded-xl bg-red-600 font-semibold text-white disabled:opacity-60"
              >
                {saving ? t("saving") : t("submitMismatch")}
              </button>
            </form>
          ) : null}
          {mode === "match" ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void post(`/api/requests/${request.id}/complete`, {
                  occurred_at: new Date(occurredAt).toISOString(),
                  truck_plate: truckPlate,
                  signatory,
                });
              }}
            >
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-slate-700">{t("actualTime")}</span>
                <input
                  required
                  type="datetime-local"
                  value={occurredAt}
                  onChange={(e) => setOccurredAt(e.target.value)}
                  className="min-h-14 rounded-xl border border-slate-300 px-4 text-lg"
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-slate-700">{t("actualPlate")}</span>
                <input
                  required
                  value={truckPlate}
                  onChange={(e) => setTruckPlate(e.target.value)}
                  className="min-h-14 rounded-xl border border-slate-300 px-4 text-lg"
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-slate-700">{t("signatory")}</span>
                <input
                  required
                  value={signatory}
                  onChange={(e) => setSignatory(e.target.value)}
                  placeholder={t("signatoryPlaceholder")}
                  className="min-h-14 rounded-xl border border-slate-300 px-4 text-lg"
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="min-h-14 w-full rounded-xl bg-emerald-600 text-lg font-semibold text-white disabled:opacity-60"
              >
                {saving ? t("saving") : t("completeRequest")}
              </button>
            </form>
          ) : null}
        </section>
      ) : null}

      {role === "main" && request.status === "discrepancy" ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void post(`/api/requests/${request.id}/resolve`, { note });
          }}
        >
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium text-slate-700">{t("resolutionNote")}</span>
            <textarea
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-24 rounded-xl border border-slate-300 px-4 py-3"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="min-h-12 w-full rounded-xl bg-amber-600 font-semibold text-white disabled:opacity-60"
          >
            {saving ? t("saving") : t("submitResolution")}
          </button>
        </form>
      ) : null}

      {request.status === "pending" && role !== "external" ? (
        <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900">{t("waitingExternal")}</p>
      ) : null}
      {request.status === "discrepancy" && role !== "main" ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{t("waitingMain")}</p>
      ) : null}

      {error ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">{t("auditTrail")}</h2>
        <ol className="space-y-2">
          {request.events.map((event) => (
            <li key={event.id} className="rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-slate-200">
              <p className="font-medium text-slate-900">
                {t(eventKey(event.event_type))} · {event.actor_name}
              </p>
              <p className="text-slate-500">{formatDt(event.created_at, locale)}</p>
              {event.note ? <p className="mt-1 text-slate-700">{event.note}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
