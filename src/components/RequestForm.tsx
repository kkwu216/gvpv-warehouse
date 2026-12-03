"use client";

import { errorText } from "@/lib/error-text";
import type { InStockMold } from "@/lib/inventory";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarcodeScanner } from "./BarcodeScanner";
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
  const [stock, setStock] = useState<InStockMold[]>([]);
  const [picker, setPicker] = useState<number | null>(null);
  const [scanning, setScanning] = useState<number | null>(null);

  useEffect(() => {
    if (direction !== "out") {
      setPicker(null);
      return;
    }
    let cancelled = false;
    void fetch("/api/inventory")
      .then(async (res) => {
        const data = (await res.json()) as InStockMold[] | { error?: string };
        if (!cancelled && Array.isArray(data)) setStock(data);
      })
      .catch(() => {
        if (!cancelled) setStock([]);
      });
    return () => {
      cancelled = true;
    };
  }, [direction]);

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
        {molds.map((mold, index) => {
          const query = mold.trim().toUpperCase();
          const taken = new Set(
            molds
              .filter((_, i) => i !== index)
              .map((value) => value.trim().toUpperCase())
              .filter(Boolean),
          );
          const matches =
            direction === "out"
              ? stock.filter((item) => {
                  const name = item.mold_number.toUpperCase();
                  if (taken.has(name)) return false;
                  return query === "" || name.includes(query);
                })
              : [];
          return (
            <div key={index} className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  required
                  value={mold}
                  onChange={(e) => {
                    updateMold(index, e.target.value);
                    if (direction === "out") setPicker(index);
                  }}
                  onFocus={() => {
                    if (direction === "out") setPicker(index);
                  }}
                  className="min-h-14 min-w-0 flex-1 rounded-xl border border-slate-300 px-4 text-lg uppercase"
                  placeholder={t("moldPlaceholder")}
                  autoComplete="off"
                />
                {direction === "out" ? (
                  <button
                    type="button"
                    onClick={() => setPicker((current) => (current === index ? null : index))}
                    className="min-h-14 min-w-14 rounded-xl border border-sky-600 px-3 text-sm font-medium text-sky-700"
                  >
                    {t("chooseInStock")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (direction !== "in") {
                        setError(t("ERR_INVALID_DIRECTION"));
                        return;
                      }
                      setScanning(index);
                    }}
                    className="min-h-14 min-w-14 rounded-xl border border-sky-600 px-3 text-sm font-medium text-sky-700"
                  >
                    {t("scanBarcode")}
                  </button>
                )}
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
              {direction === "out" && picker === index ? (
                <ul className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                  {matches.length === 0 ? (
                    <li className="px-4 py-3 text-sm text-slate-500">{t("noMoldMatch")}</li>
                  ) : (
                    matches.map((item) => (
                      <li key={item.mold_number}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            updateMold(index, item.mold_number);
                            setPicker(null);
                          }}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-sky-50"
                        >
                          <span className="font-semibold tracking-wide text-slate-900">{item.mold_number}</span>
                          <span className="text-sm text-slate-500">{item.dr_number ?? ""}</span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              ) : null}
            </div>
          );
        })}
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
      {scanning !== null ? (
        <BarcodeScanner
          onClose={() => setScanning(null)}
          onResult={(text) => {
            updateMold(scanning, text.toUpperCase());
            setScanning(null);
          }}
        />
      ) : null}
    </form>
  );
}
