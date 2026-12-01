"use client";

import { useEffect, useRef, useState } from "react";
import { compileImageUrlsToMindBlob } from "@/lib/mindar-compiler";

type ScanDataResponse =
  | { state: "empty" }
  | { state: "ready" }
  | { state: "rebuild"; imageUrls: string[]; ids: string[] };

type NoteState = "hidden" | "building" | "ready";

type NetworkInfoLike = {
  saveData?: boolean;
};

let activeRebuildPromise: Promise<boolean> | null = null;

function isDataSaverOn(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (navigator as Navigator & { connection?: NetworkInfoLike })
    .connection;
  return conn?.saveData === true;
}

function waitForPageLoad(signal: AbortSignal): Promise<void> {
  if (document.readyState === "complete") {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onLoad = () => {
      cleanup();
      resolve();
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };
    const cleanup = () => {
      window.removeEventListener("load", onLoad);
      signal.removeEventListener("abort", onAbort);
    };
    window.addEventListener("load", onLoad, { once: true });
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function waitForBrowserIdle(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    let idleId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      signal.removeEventListener("abort", onAbort);
      if (idleId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    };

    const onAbort = () => {
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };

    const done = () => {
      cleanup();
      resolve();
    };

    signal.addEventListener("abort", onAbort, { once: true });

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(done, { timeout: 3000 });
    } else {
      timeoutId = setTimeout(done, 300);
    }
  });
}

async function uploadCombinedMind(
  signedUrl: string,
  blob: Blob,
  signal: AbortSignal,
): Promise<void> {
  const formData = new FormData();
  formData.append("cacheControl", "3600");
  formData.append(
    "",
    new File([blob], "combined.mind", { type: "application/octet-stream" }),
  );

  const res = await fetch(signedUrl, {
    method: "PUT",
    body: formData,
    signal,
  });

  if (!res.ok) {
    throw new Error("UPLOAD_FAILED");
  }
}

async function fetchScanState(signal: AbortSignal): Promise<ScanDataResponse | null> {
  const res = await fetch("/api/scan/data", {
    cache: "no-store",
    signal,
  });
  if (!res.ok) {
    return null;
  }
  return (await res.json().catch(() => null)) as ScanDataResponse | null;
}

export function BackgroundScannerPrebuild() {
  const [noteState, setNoteState] = useState<NoteState>("hidden");
  const [dismissed, setDismissed] = useState(false);
  const isLeavingRef = useRef(false);

  useEffect(() => {
    if (isDataSaverOn() || document.hidden || activeRebuildPromise) {
      return;
    }

    const controller = new AbortController();
    let mounted = true;
    let readyHideTimer: ReturnType<typeof setTimeout> | null = null;

    const handleLeave = () => {
      isLeavingRef.current = true;
      controller.abort();
    };

    window.addEventListener("pagehide", handleLeave);
    window.addEventListener("beforeunload", handleLeave);

    const canRun = () =>
      mounted &&
      !controller.signal.aborted &&
      !isLeavingRef.current &&
      !document.hidden &&
      !isDataSaverOn();

    async function executeSingleAttempt(
      imageUrls: string[],
      ids: string[],
    ): Promise<"done" | "noop" | "failed"> {
      if (!canRun() || imageUrls.length === 0 || ids.length === 0) {
        return "noop";
      }

      const mindBlob = await compileImageUrlsToMindBlob(imageUrls);
      if (!canRun()) {
        return "noop";
      }

      const startRes = await fetch("/api/scan/tracking/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
        signal: controller.signal,
      });

      if (!startRes.ok) {
        return "failed";
      }

      const startData = (await startRes.json().catch(() => null)) as {
        signedUrl?: string;
      } | null;

      if (!startData?.signedUrl || !canRun()) {
        return startData?.signedUrl ? "noop" : "failed";
      }

      await uploadCombinedMind(startData.signedUrl, mindBlob, controller.signal);
      if (!canRun()) {
        return "noop";
      }

      const finishRes = await fetch("/api/scan/tracking/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
        signal: controller.signal,
      });

      return finishRes.ok ? "done" : "failed";
    }

    async function run() {
      try {
        const initial = await fetchScanState(controller.signal);
        if (!initial || initial.state !== "rebuild" || !canRun()) {
          return;
        }

        await waitForPageLoad(controller.signal);
        await waitForBrowserIdle(controller.signal);

        if (!canRun() || activeRebuildPromise) {
          return;
        }

        const rebuildJob = (async (): Promise<boolean> => {
          if (mounted) {
            setNoteState("building");
          }

          let currentData: ScanDataResponse | null = initial;

          // At most 2 attempts total (initial + 1 retry per page load).
          for (let attempt = 0; attempt < 2; attempt++) {
            if (!canRun()) {
              return false;
            }

            if (attempt === 1) {
              currentData = await fetchScanState(controller.signal);
            }

            if (!currentData || currentData.state !== "rebuild") {
              return false;
            }

            try {
              const outcome = await executeSingleAttempt(
                currentData.imageUrls,
                currentData.ids,
              );
              if (outcome === "done") {
                return true;
              }
              if (outcome === "noop") {
                return false;
              }
            } catch {
              // Silent failure; retry at most once below on attempt 0.
            }
          }

          return false;
        })();

        activeRebuildPromise = rebuildJob;
        let succeeded = false;
        try {
          succeeded = await rebuildJob;
        } finally {
          activeRebuildPromise = null;
        }

        if (!mounted) return;

        if (succeeded) {
          setNoteState("ready");
          readyHideTimer = setTimeout(() => {
            if (mounted) {
              setNoteState("hidden");
            }
          }, 3000);
        } else {
          setNoteState("hidden");
        }
      } catch {
        activeRebuildPromise = null;
        if (mounted) {
          setNoteState("hidden");
        }
      }
    }

    void run();

    return () => {
      mounted = false;
      controller.abort();
      if (readyHideTimer !== null) {
        clearTimeout(readyHideTimer);
      }
      window.removeEventListener("pagehide", handleLeave);
      window.removeEventListener("beforeunload", handleLeave);
    };
  }, []);

  if (dismissed || noteState === "hidden") {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        bottom: "max(1.25rem, env(safe-area-inset-bottom))",
        left: "max(1.25rem, env(safe-area-inset-left))",
      }}
      className="fixed z-30 flex max-w-[calc(100vw-6.5rem)] items-center gap-2.5 rounded-full border border-zinc-200 bg-white/95 px-3.5 py-2 text-xs font-medium text-zinc-800 shadow-md backdrop-blur-xs dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-100"
    >
      <span
        className={
          noteState === "ready"
            ? "inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-500"
            : "inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-amber-500"
        }
      />
      <span className="truncate">
        {noteState === "ready"
          ? "Scanner ready"
          : "Getting your scanner ready..."}
      </span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => setDismissed(true)}
        className="ml-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
      >
        &times;
      </button>
    </div>
  );
}
