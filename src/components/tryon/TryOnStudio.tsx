"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { addToCart } from "@/lib/cart-store";
import type { ProductArtInfo } from "@/lib/products";
import { formatPrice } from "@/lib/site";
import type { TryOnAsset } from "@/lib/tryon";
import { drawScene, syncCanvasSize } from "./draw";
import { noSmoothing, Smoother } from "./one-euro";
import { extraDropFor, place, type DrawOp, type Finger, type PlaceOptions } from "./placement";
import { Trackers, type Detection } from "./trackers";

export type StudioProps = {
  asset: TryOnAsset;
  slug: string;
  name: string;
  price: number;
  art: ProductArtInfo;
  option?: { name: string; values: string[] };
  onClose: () => void;
};

type Source = "camera" | "photo";
type CamState = "starting" | "on" | "denied" | "nocamera" | "unsupported";
type Models = "loading" | "ready" | "error";

/** How long tracking may drop out before the overlay is hidden. */
const LOST_GRACE_MS = 250;

const FINGERS: { id: Finger; label: string }[] = [
  { id: "index", label: "Index" },
  { id: "middle", label: "Middle" },
  { id: "ring", label: "Ring" },
];

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

function cameraError(err: unknown): CamState {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  return "nocamera";
}

const CAMERA_MESSAGES: Partial<Record<CamState, { title: string; body: string }>> = {
  denied: {
    title: "Camera access is off",
    body: "Allow camera access for this site in your browser settings and reopen the try-on, or use a photo instead.",
  },
  nocamera: {
    title: "No camera found",
    body: "We couldn't open a camera on this device. You can still try the piece on a photo.",
  },
  unsupported: {
    title: "Camera not available",
    body: "This browser can't open the camera here. You can still try the piece on a photo.",
  },
};

function Svg({ children, className = "h-5 w-5" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function RoundButton({ label, caption, onClick, children, disabled }: { label: string; caption: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="group flex w-20 flex-col items-center gap-1.5 text-[0.6rem] uppercase tracking-[0.16em] text-ivory/75 disabled:pointer-events-none disabled:opacity-30"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-ivory/30 bg-ink/40 text-ivory backdrop-blur transition-colors duration-300 group-hover:border-ivory group-hover:bg-ivory group-hover:text-ink">
        {children}
      </span>
      {caption}
    </button>
  );
}

function Chips<T extends string>({ label, items, value, onChange }: { label: string; items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center justify-center gap-1.5">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="radio"
          aria-checked={value === it.id}
          onClick={() => onChange(it.id)}
          className={`h-8 min-w-12 rounded-full px-3.5 text-[0.68rem] uppercase tracking-[0.16em] transition-colors duration-300 ${
            value === it.id ? "bg-ivory text-ink" : "border border-ivory/30 bg-ink/40 text-ivory/85 backdrop-blur hover:border-ivory"
          }`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** Full-screen camera (or photo) try-on. Rendered into <body> via a portal. */
export function TryOnStudio({ asset, slug, name, price, art, option, onClose }: StudioProps) {
  const [source, setSource] = useState<Source>("camera");
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [cam, setCam] = useState<CamState>("starting");
  const [canFlip, setCanFlip] = useState(false);
  const [models, setModels] = useState<Models>("loading");
  const [delegate, setDelegate] = useState<string>("");
  const [tracked, setTracked] = useState<boolean | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [finger, setFinger] = useState<Finger>("ring");
  const [choice, setChoice] = useState(option?.values[0]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const trackersRef = useRef<Trackers | null>(null);
  const jewelRef = useRef<HTMLImageElement | null>(null);
  const photoRef = useRef<HTMLImageElement | null>(null);
  const trackedRef = useRef<boolean | null>(null);
  // What the render loop needs from React state, without restarting it.
  const live = useRef<{ source: Source; mirror: boolean; opts: PlaceOptions }>({
    source: "camera",
    mirror: true,
    opts: { finger: "ring", extraDropMm: 0 },
  });

  const mirror = source === "camera" && facing === "user";
  const extraDropMm = asset.kind === "necklace" ? extraDropFor(option, choice) : 0;
  useEffect(() => {
    live.current = { source, mirror, opts: { finger, extraDropMm } };
  }, [source, mirror, finger, extraDropMm]);

  // Dialog basics: scroll lock, Esc to close, focus in and back out.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  // MediaPipe tasks for this product + the jewellery PNG.
  useEffect(() => {
    let cancelled = false;
    Promise.all([Trackers.create(asset.kind), loadImage(asset.src)])
      .then(([trackers, img]) => {
        if (cancelled) return trackers.close();
        trackersRef.current = trackers;
        jewelRef.current = img;
        setDelegate(trackers.delegate);
        setModels("ready");
      })
      .catch((err) => {
        console.error("[try-on] could not load", err);
        if (!cancelled) setModels("error");
      });
    return () => {
      cancelled = true;
      trackersRef.current?.close();
      trackersRef.current = null;
      jewelRef.current = null;
    };
  }, [asset.kind, asset.src]);

  // Camera stream; restarted when flipping, stopped while showing a photo.
  useEffect(() => {
    if (source !== "camera") return;
    const video = videoRef.current!;
    let cancelled = false;
    let stream: MediaStream | null = null;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCam("unsupported");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (cancelled) return;
        video.srcObject = stream;
        await video.play().catch(() => {});
        if (cancelled) return;
        setCam("on");
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) setCanFlip(devices.filter((d) => d.kind === "videoinput").length > 1);
      } catch (err) {
        if (!cancelled) setCam(cameraError(err));
      }
    })();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      // Also stop a stream that resolved after cleanup began.
      (video.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    };
  }, [source, facing]);

  // Uploaded photo: decode it, revoke its object URL when replaced/closed.
  useEffect(() => {
    if (!photoUrl) return;
    let cancelled = false;
    loadImage(photoUrl)
      .then((img) => {
        if (!cancelled) photoRef.current = img;
      })
      .catch(() => {
        if (!cancelled) setTracked(false);
      });
    return () => {
      cancelled = true;
      photoRef.current = null;
      URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  // Render loop: detect on each new video frame, draw video + jewellery.
  useEffect(() => {
    let raf = 0;
    let lastFrameTime = -1;
    let lastSource: Source | null = null;
    let ops: DrawOp[] | null = null;
    let lostSince = 0;
    let photo: { img: HTMLImageElement; det: Detection } | null = null;
    let photoPending = false;
    let lastDelegate = "";
    const smoother = new Smoother();

    const report = (value: boolean | null) => {
      if (trackedRef.current === value) return;
      trackedRef.current = value;
      setTracked(value);
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const canvas = canvasRef.current;
      if (!canvas) return;
      syncCanvasSize(canvas);
      const { source: src, mirror: mirrored, opts } = live.current;
      const trackers = trackersRef.current;
      const jewel = jewelRef.current;
      if (trackers && trackers.delegate !== lastDelegate) {
        lastDelegate = trackers.delegate;
        setDelegate(lastDelegate);
      }
      if (trackers?.broken) {
        trackersRef.current = null;
        trackers.close();
        setModels("error");
        return;
      }
      if (src !== lastSource) {
        lastSource = src;
        ops = null;
        lostSince = 0;
        smoother.reset();
        report(null);
      }

      if (src === "photo") {
        const img = photoRef.current;
        if (!img) return canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
        if (trackers && !photoPending && photo?.img !== img) {
          photoPending = true;
          report(null);
          trackers
            .setMode("IMAGE")
            .then(() => {
              const det = trackers.detect(img);
              if (det) photo = { img, det };
            })
            .finally(() => (photoPending = false));
        }
        const det = photo?.img === img ? photo.det : null;
        const placed = det && jewel ? place(asset, det, img.naturalWidth, img.naturalHeight, noSmoothing, opts) : null;
        if (det) report(!!placed);
        drawScene(canvas, img, img.naturalWidth, img.naturalHeight, "contain", false, jewel, placed);
        return;
      }

      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth) return;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (trackers && jewel && !trackers.busy) {
        if (trackers.mode !== "VIDEO") {
          void trackers.setMode("VIDEO");
        } else if (video.currentTime !== lastFrameTime) {
          lastFrameTime = video.currentTime;
          const det = trackers.detect(video);
          if (det) {
            const now = performance.now();
            const placed = place(asset, det, vw, vh, smoother.at(now), opts);
            if (placed) {
              ops = placed;
              lostSince = 0;
            } else {
              lostSince ||= now;
              if (now - lostSince > LOST_GRACE_MS) {
                ops = null;
                smoother.reset();
              }
            }
            report(ops !== null);
          }
        }
      }
      drawScene(canvas, video, vw, vh, "cover", mirrored, jewel, ops);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [asset]);

  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoUrl(URL.createObjectURL(file));
    setSource("photo");
    setTracked(null);
  };

  const backToCamera = () => {
    setCam("starting");
    setPhotoUrl(null);
    setSource("camera");
  };

  const flip = () => {
    setCam("starting");
    setFacing((f) => (f === "user" ? "environment" : "user"));
  };

  const snapshot = () => {
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jorzz-aura-${slug}-try-on.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  const addToBag = () => {
    onClose();
    addToCart({ slug, name, price, art, optionName: option?.name, optionValue: option ? choice : undefined });
  };

  const isRing = asset.kind === "ring";
  const camError = source === "camera" ? CAMERA_MESSAGES[cam] : undefined;
  const loading = models === "loading" || (source === "camera" && cam === "starting") || (source === "photo" && tracked === null && models === "ready");
  const phase = models === "error" || camError ? "error" : loading ? "loading" : source === "photo" ? "photo" : "live";
  const showHint = models === "ready" && !loading && !camError && tracked === false;
  const hint =
    source === "photo"
      ? isRing
        ? "We couldn't find a hand in this photo. Try a clear shot of the back of your hand."
        : "We couldn't find a face in this photo. Try a clear, front-facing one."
      : isRing
        ? "Hold your hand up to the camera"
        : asset.kind === "necklace"
          ? "Show your face and neck"
          : "Show your face";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Try on ${name}`}
      className="overlay-in fixed inset-0 z-[100] flex flex-col overflow-hidden bg-ink text-ivory"
      data-tryon-phase={phase}
      data-tryon-tracked={tracked === null ? "" : String(tracked)}
      data-tryon-delegate={delegate}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label={`Preview of ${name}`} role="img" />
      <video ref={videoRef} playsInline muted className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0" />
      <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={onPhoto} data-tryon-file />

      {/* Top bar */}
      <div className="relative z-10 flex items-start justify-between gap-4 bg-linear-to-b from-ink/75 to-transparent px-5 pb-12 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
        <div className="min-w-0 pt-1">
          <p className="eyebrow text-gold!">Virtual try-on</p>
          <h2 className="mt-1 truncate font-serif text-2xl leading-tight sm:text-3xl">{name}</h2>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close try-on"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ivory/30 bg-ink/40 backdrop-blur transition-colors duration-300 hover:bg-ivory hover:text-ink"
        >
          <Svg>
            <path d="M6 6l12 12M18 6L6 18" />
          </Svg>
        </button>
      </div>

      {/* Status */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-6" aria-live="polite">
        {models === "error" ? (
          <div className="fade-up max-w-sm bg-ink/85 px-6 py-6 text-center backdrop-blur">
            <p className="font-serif text-2xl">The try-on couldn&apos;t load</p>
            <p className="mt-2 text-sm text-ivory/70">Please check your connection and try again, or use another browser.</p>
          </div>
        ) : camError ? (
          <div className="fade-up max-w-sm bg-ink/85 px-6 py-6 text-center backdrop-blur">
            <p className="font-serif text-2xl">{camError.title}</p>
            <p className="mt-2 text-sm leading-relaxed text-ivory/70">{camError.body}</p>
            <button type="button" className="btn btn-light mt-6" onClick={() => fileRef.current?.click()}>
              Upload a photo instead
            </button>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <span className="h-9 w-9 animate-spin rounded-full border border-ivory/20 border-t-gold" aria-hidden="true" />
            <p className="text-[0.72rem] uppercase tracking-[0.2em] text-ivory/80">Preparing try-on…</p>
          </div>
        ) : showHint ? (
          <p className="fade-up max-w-xs rounded-full bg-ink/60 px-5 py-2.5 text-center text-sm text-ivory/90 backdrop-blur">{hint}</p>
        ) : null}
      </div>

      {/* Controls */}
      <div className="relative z-10 space-y-4 bg-linear-to-t from-ink/90 via-ink/60 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-14 sm:px-8">
        <div className="mx-auto flex max-w-md flex-col items-center gap-2.5">
          {isRing && <Chips label="Finger" items={FINGERS} value={finger} onChange={setFinger} />}
          {option && option.values.length > 1 && (
            <Chips label={option.name} items={option.values.map((v) => ({ id: v, label: v }))} value={choice ?? option.values[0]} onChange={setChoice} />
          )}
        </div>

        <div className="mx-auto flex max-w-md items-center justify-between">
          {source === "photo" ? (
            <RoundButton label="Use the camera" caption="Camera" onClick={backToCamera}>
              <Svg>
                <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.3l1.4-2h7.6l1.4 2h2.3A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
                <circle cx="12" cy="13" r="3.6" />
              </Svg>
            </RoundButton>
          ) : (
            <RoundButton label="Upload a photo instead" caption="Photo" onClick={() => fileRef.current?.click()}>
              <Svg>
                <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
                <circle cx="9" cy="10" r="1.6" />
                <path d="M20.5 16l-5-5-9 8.5" />
              </Svg>
            </RoundButton>
          )}

          <button
            type="button"
            onClick={snapshot}
            disabled={phase !== "live" && phase !== "photo"}
            aria-label="Save a snapshot"
            title="Save a snapshot"
            className="group flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full border-2 border-ivory/80 transition-transform duration-300 ease-[var(--ease-lux)] active:scale-95 disabled:opacity-30"
          >
            <span className="h-14 w-14 rounded-full bg-ivory transition-colors duration-300 group-hover:bg-gold" />
          </button>

          <RoundButton label="Switch camera" caption="Flip" onClick={flip} disabled={source !== "camera" || !canFlip}>
            <Svg>
              <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4.5v4h-4M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 19.5v-4h4" />
            </Svg>
          </RoundButton>
        </div>

        <div className="mx-auto max-w-md">
          <button type="button" className="btn btn-light w-full" onClick={addToBag}>
            Add to bag · {formatPrice(price)}
            {option && choice ? <span className="text-ink/60">· {choice}</span> : null}
          </button>
          <p className="mt-3 flex items-center justify-center gap-2 text-center text-[0.68rem] tracking-[0.06em] text-ivory/60">
            <Svg className="h-3.5 w-3.5">
              <rect x="5" y="10.5" width="14" height="10" rx="1.5" />
              <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
            </Svg>
            Runs on your device — nothing is uploaded.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
