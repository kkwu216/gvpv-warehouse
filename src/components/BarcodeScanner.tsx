"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";

export function BarcodeScanner({
  onResult,
  onClose,
}: {
  onResult: (text: string) => void;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const preview = video;
    let stopped = false;
    let stop = () => {};

    async function start() {
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      if (stopped) return;
      const reader = new BrowserMultiFormatReader();
      const done = (text: string) => {
        if (stopped) return;
        stopped = true;
        stop();
        onResultRef.current(text.trim());
      };
      try {
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } } },
          preview,
          (result) => {
            const text = result?.getText();
            if (text) done(text);
          },
        );
        stop = () => controls.stop();
      } catch {
        if (stopped) return;
        try {
          const controls = await reader.decodeFromVideoDevice(undefined, preview, (result) => {
            const text = result?.getText();
            if (text) done(text);
          });
          stop = () => controls.stop();
        } catch {
          if (!stopped) setFailed(true);
        }
      }
    }

    void start();
    return () => {
      stopped = true;
      stop();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm">{failed ? t("scanFailed") : t("scanPrompt")}</p>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-medium">
          {t("closeScan")}
        </button>
      </div>
      <video ref={videoRef} className="min-h-0 flex-1 object-cover" muted playsInline />
    </div>
  );
}
