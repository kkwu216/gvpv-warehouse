"use client";

import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  GlobalHistogramBinarizer,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from "@zxing/library";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";

type DetectedBarcode = { rawValue?: string };
type BarcodeDetectorLike = {
  detect: (source: CanvasImageSource) => Promise<DetectedBarcode[]>;
};
type BarcodeDetectorCtor = {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
};

const FORMATS = [BarcodeFormat.CODE_39, BarcodeFormat.CODE_128];

function nativeFormats(supported: string[]): string[] {
  const wanted = ["code_39", "code_128"];
  const known = supported.filter((format) => wanted.includes(format));
  return known.length > 0 ? known : wanted;
}

/** Code 39 wraps the payload in asterisks. Keep the payload only. */
function cleanCode(raw: string): string {
  return raw.replace(/^\*+|\*+$/g, "").replace(/\s+/g, "").toUpperCase();
}

function drawTurn(video: HTMLVideoElement, canvas: HTMLCanvasElement, quarterTurns: number): boolean {
  const sourceWidth = video.videoWidth;
  const sourceHeight = video.videoHeight;
  if (!sourceWidth || !sourceHeight) return false;
  const scale = Math.min(1, 1600 / Math.max(sourceWidth, sourceHeight));
  const width = Math.round(sourceWidth * scale);
  const height = Math.round(sourceHeight * scale);
  const sideways = quarterTurns % 2 === 1;
  canvas.width = sideways ? height : width;
  canvas.height = sideways ? width : height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((quarterTurns * Math.PI) / 2);
  ctx.drawImage(video, -width / 2, -height / 2, width, height);
  return true;
}

/** The on-screen frame covers the middle band. Decode only that band. */
function barcodeBand(canvas: HTMLCanvasElement): HTMLCanvasElement | null {
  const bandHeight = Math.round(canvas.height * 0.28);
  const y = Math.round((canvas.height - bandHeight) / 2);
  if (bandHeight < 20 || canvas.width < 20) return null;
  const band = document.createElement("canvas");
  band.width = canvas.width;
  band.height = bandHeight;
  const ctx = band.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(canvas, 0, y, canvas.width, bandHeight, 0, 0, canvas.width, bandHeight);
  return band;
}

function readCanvas(reader: MultiFormatReader, canvas: HTMLCanvasElement, histogram: boolean): string | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || canvas.width === 0 || canvas.height === 0) return null;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = new Int32Array(canvas.width * canvas.height);
  const src = image.data;
  for (let i = 0, p = 0; i < src.length; i += 4, p += 1) {
    pixels[p] = (src[i] << 16) | (src[i + 1] << 8) | src[i + 2];
  }
  try {
    const source = new RGBLuminanceSource(pixels, canvas.width, canvas.height);
    const bitmap = new BinaryBitmap(histogram ? new GlobalHistogramBinarizer(source) : new HybridBinarizer(source));
    const result = reader.decode(bitmap);
    reader.reset();
    return result.getText();
  } catch {
    reader.reset();
    return null;
  }
}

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
    const preview: HTMLVideoElement = video;
    let stopped = false;
    let timer = 0;
    let stream: MediaStream | null = null;
    let pending = "";

    const finish = (text: string) => {
      if (stopped) return;
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      onResultRef.current(text);
    };

    const consider = (raw: string) => {
      const text = cleanCode(raw);
      if (text.length < 4) return;
      if (pending === text) finish(text);
      else pending = text;
    };

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
      } catch {
        if (!stopped) setFailed(true);
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      preview.srcObject = stream;
      preview.muted = true;
      await preview.play();

      const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
      let detector: BarcodeDetectorLike | null = null;
      if (Detector) {
        const supported = (await Detector.getSupportedFormats?.()) ?? [];
        detector = new Detector({ formats: nativeFormats(supported) });
      }
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, FORMATS);
      hints.set(DecodeHintType.TRY_HARDER, true);
      const reader = new MultiFormatReader();
      reader.setHints(hints);
      const canvas = document.createElement("canvas");
      const turns = [0, 1, 3];
      let turn = 0;

      const tick = async () => {
        if (stopped) return;
        const quarter = turns[turn % turns.length];
        turn += 1;
        if (drawTurn(preview, canvas, quarter)) {
          const band = barcodeBand(canvas);
          if (band) {
            try {
              if (detector) {
                const found = await detector.detect(band);
                for (const code of found) {
                  if (code.rawValue) consider(code.rawValue);
                }
              }
            } catch {
              detector = null;
            }
            const decoded = readCanvas(reader, band, turn % 2 === 0);
            if (decoded) consider(decoded);
          }
        }
        if (!stopped) timer = window.setTimeout(() => void tick(), 180);
      };
      timer = window.setTimeout(() => void tick(), 300);
    }

    void start();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="text-sm">{failed ? t("scanFailed") : t("scanPrompt")}</p>
        <button type="button" onClick={onClose} className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium">
          {t("closeScan")}
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <video ref={videoRef} className="h-full w-full object-cover" muted playsInline autoPlay />
        <div className="pointer-events-none absolute top-1/2 right-6 left-6 h-[28%] -translate-y-1/2 rounded-xl border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
      </div>
    </div>
  );
}
