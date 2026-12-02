"use client";

import { errorText } from "@/lib/error-text";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale } from "./LocaleProvider";

export function RequestForm() {
  const { t } = useLocale();
  const router = useRouter();
  const [direction, setDirection] = useState<"" | "in" | "out">("");
  const [molds, setMolds] = useState<string[]>([""]);
  const [truckPlate, setTruckPlate] = useState("");
  const [transportNote, setTransportNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function updateMold(index: number, value: string) {
    setMolds((current) => current.map((mold, i) => (i === index ? value : mold)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          direction,
          truck_plate: truckPlate,
          transport_note: transportNote,
          molds,
        }),
      });
      const data = (await res.json()) as { error?: string; mold?: string; id?: number };
      if (!res.ok || !data.id) {
        setError(errorText(t, data, t("saveFailed")));
        return;
      }
      router.push(`/requests/${data.id}`);
      router.refresh();
    } catch {
      setError(t("networkError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">{t("newRequestTitle")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("qtyFixed")}</p>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium text-slate-700">{t("directionLabel")}</span>
        <select
          required
          value={direction}
          onChange={(e) => setDirection(e.target.value as "" | "in" | "out")}
          className="min-h-14 rounded-xl border border-slate-300 bg-white px-4 text-lg"
        >
          <option value="">{t("chooseDirection")}</option>
          <option value="in">{t("movementIn")}</option>
          <option value="out">{t("movementOut")}</option>
        </select>
      </label>
      <div className="flex flex-col gap-3">
        <span className="text-sm font-medium text-slate-700">{t("moldNumber")}</span>
        {molds.map((mold, index) => (
          <div key={index} className="flex gap-2">
            <input
              required
              value={mold}
              onChange={(e) => updateMold(index, e.target.value)}
              className="min-h-14 min-w-0 flex-1 rounded-xl border border-slate-300 px-4 text-lg uppercase"
              placeholder={t("moldPlaceholder")}
              autoComplete="off"
            />
            {molds.length > 1 ? (
              <button
                type="button"
                onClick={() => setMolds((current) => current.filter((_, i) => i !== index))}
                className="min-h-14 rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-700"
              >
                {t("removeLine")}
              </button>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setMolds((current) => [...current, ""])}
          className="min-h-12 rounded-xl border border-dashed border-slate-400 text-sm font-medium text-slate-700"
        >
          {t("addLine")}
        </button>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium text-slate-700">{t("plannedPlate")}</span>
        <input
          required
          value={truckPlate}
          onChange={(e) => setTruckPlate(e.target.value)}
          className="min-h-14 rounded-xl border border-slate-300 px-4 text-lg"
          placeholder={t("platePlaceholder")}
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium text-slate-700">{t("transportNote")}</span>
        <textarea
          value={transportNote}
          onChange={(e) => setTransportNote(e.target.value)}
          className="min-h-24 rounded-xl border border-slate-300 px-4 py-3 text-base"
          placeholder={t("transportPlaceholder")}
        />
      </label>
      {error ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={saving}
        className="min-h-14 rounded-xl bg-sky-600 text-lg font-semibold text-white active:bg-sky-700 disabled:opacity-60"
      >
        {saving ? t("saving") : t("createRequest")}
      </button>
    </form>
  );
}
