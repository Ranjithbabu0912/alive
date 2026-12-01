"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  MAX_TITLE_LENGTH,
  validateTitle,
  type ExperienceRow,
} from "@/lib/experiences";
import { BrandLogo } from "@/app/_components/BrandLogo";

type ExperienceDetailClientProps = {
  experience: ExperienceRow;
  imageUrl: string | null;
  videoUrl: string | null;
};

const emptySubscribe = () => () => {};

export function ExperienceDetailClient({
  experience,
  imageUrl,
  videoUrl,
}: ExperienceDetailClientProps) {
  const router = useRouter();
  const [title, setTitle] = useState(experience.title);
  const [savedTitle, setSavedTitle] = useState(experience.title);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renameSuccess, setRenameSuccess] = useState<string | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);

  const [showConfirm, setShowConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isOpen, setIsOpen] = useState(Boolean(experience.is_open));
  const [showOpenConfirm, setShowOpenConfirm] = useState(false);
  const [isTogglingShare, setIsTogglingShare] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const shareId = experience.share_id ?? null;
  const sharePath = shareId ? `/s/${shareId}` : "";
  const fullShareUrl = sharePath
    ? origin
      ? `${origin}${sharePath}`
      : sharePath
    : "";

  useEffect(() => {
    if (!shareId || !origin) return;
    const url = `${origin}/s/${shareId}`;
    let cancelled = false;
    QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "M",
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shareId, origin]);

  async function updateShareStatus(nextOpen: boolean) {
    setShareError(null);
    setIsTogglingShare(true);
    try {
      const res = await fetch(`/api/experiences/${experience.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_open: nextOpen }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        experience?: ExperienceRow;
      };
      if (!res.ok) {
        setShareError(data.error ?? "Could not update share status.");
        return;
      }
      setIsOpen(Boolean(data.experience?.is_open ?? nextOpen));
      setShowOpenConfirm(false);
      router.refresh();
    } catch {
      setShareError("Network error while updating share status.");
    } finally {
      setIsTogglingShare(false);
    }
  }

  function handleToggleClick() {
    setShareError(null);
    if (!isOpen) {
      setShowOpenConfirm(true);
    } else {
      void updateShareStatus(false);
    }
  }

  async function handleCopyLink() {
    if (!fullShareUrl) return;
    setShareError(null);
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareError(
        "Could not copy automatically. Please copy the link manually.",
      );
    }
  }

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    setRenameError(null);
    setRenameSuccess(null);

    const check = validateTitle(title);
    if (!check.ok) {
      setRenameError(check.error);
      return;
    }

    setIsRenaming(true);
    try {
      const res = await fetch(`/api/experiences/${experience.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: check.title }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        experience?: ExperienceRow;
      };
      if (!res.ok) {
        setRenameError(data.error ?? "Could not rename experience.");
        return;
      }
      const nextTitle = data.experience?.title ?? check.title;
      setTitle(nextTitle);
      setSavedTitle(nextTitle);
      setRenameSuccess("Title updated.");
      router.refresh();
    } catch {
      setRenameError("Network error while renaming. Please try again.");
    } finally {
      setIsRenaming(false);
    }
  }

  async function handleDelete() {
    setDeleteError(null);
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/experiences/${experience.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setDeleteError(data.error ?? "Could not delete experience.");
        setIsDeleting(false);
        return;
      }
      router.push("/home");
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting. Please try again.");
      setIsDeleting(false);
    }
  }

  const isPendingUpload = experience.status !== "ready";

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link
            href="/home"
            className="text-sm font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            &larr; Back to library
          </Link>
          <BrandLogo size={22} />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight wrap-break-words">
            {savedTitle}
          </h1>
          <span
            className={
              isPendingUpload
                ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                : "rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
            }
          >
            {isPendingUpload ? "Upload didn't finish" : "Ready"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="border-b border-zinc-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              Target image
            </div>
            <div className="flex aspect-video items-center justify-center bg-zinc-100 dark:bg-zinc-950">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt={savedTitle}
                  className="max-h-full w-full object-contain"
                />
              ) : (
                <p className="text-xs text-zinc-500">Image unavailable</p>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="border-b border-zinc-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              Overlay video
            </div>
            <div className="flex aspect-video items-center justify-center bg-black">
              {videoUrl ? (
                <video
                  src={videoUrl}
                  controls
                  playsInline
                  className="max-h-full w-full"
                />
              ) : (
                <p className="text-xs text-zinc-400">Video unavailable</p>
              )}
            </div>
          </section>
        </div>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold">Rename experience</h2>
          <form
            onSubmit={handleRename}
            className="mt-3 flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={MAX_TITLE_LENGTH}
              required
              aria-label="Experience title"
              className="h-11 flex-1 rounded-xl border border-zinc-300 bg-white px-3.5 text-base text-zinc-950 outline-none transition focus:border-zinc-950 focus:ring-2 focus:ring-zinc-950/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:border-zinc-300 dark:focus:ring-zinc-300/15"
            />
            <button
              type="submit"
              disabled={isRenaming || title.trim() === savedTitle}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-zinc-950 px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {isRenaming ? "Saving..." : "Save name"}
            </button>
          </form>
          {renameError && (
            <p
              role="alert"
              className="mt-2 text-xs text-red-600 dark:text-red-400"
            >
              {renameError}
            </p>
          )}
          {renameSuccess && (
            <p
              role="status"
              className="mt-2 text-xs text-emerald-700 dark:text-emerald-300"
            >
              {renameSuccess}
            </p>
          )}
        </section>

        {!isPendingUpload && shareId && (
          <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">Share</h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Control public access with the toggle below.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isOpen}
                disabled={isTogglingShare}
                onClick={handleToggleClick}
                className="inline-flex items-center gap-2.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-800"
              >
                <span
                  className={
                    isOpen
                      ? "inline-block h-2.5 w-2.5 rounded-full bg-emerald-500"
                      : "inline-block h-2.5 w-2.5 rounded-full bg-zinc-400"
                  }
                />
                <span>
                  {isTogglingShare ? "Updating..." : isOpen ? "Open" : "Closed"}
                </span>
              </button>
            </div>

            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Open: anyone with the link can scan this image and watch the
              video. Closed: nobody can.
            </p>

            {shareError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
              >
                {shareError}
              </p>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={fullShareUrl}
                aria-label="Share link"
                onFocus={(e) => e.target.select()}
                className="h-11 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-800 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-zinc-950 px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>

            <div className="flex flex-col items-center gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-2 shadow-xs">
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${savedTitle}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-zinc-400">
                    Generating QR...
                  </span>
                )}
              </div>
              <div className="space-y-2 text-center sm:text-left">
                <p className="text-sm font-medium">QR Code</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Print or place this QR code next to your image so anyone can
                  scan it.
                </p>
                {qrDataUrl && (
                  <a
                    href={qrDataUrl}
                    download={`alive-${shareId}-qr.png`}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Download PNG
                  </a>
                )}
              </div>
            </div>
          </section>
        )}

        <section className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/60 p-5 sm:flex-row sm:items-center dark:border-red-900/50 dark:bg-red-950/20">
          <div>
            <h2 className="text-sm font-semibold text-red-900 dark:text-red-200">
              Delete experience
            </h2>
            <p className="text-xs text-red-700 dark:text-red-300">
              Permanently removes this experience and its uploaded files.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setShowConfirm(true);
            }}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700"
          >
            Delete
          </button>
        </section>
      </main>

      {showOpenConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="open-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="space-y-1.5">
              <h2
                id="open-dialog-title"
                className="text-lg font-semibold tracking-tight"
              >
                Open share link?
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Anyone with the link or QR code will be able to scan this image
                and watch the video. You can close it again anytime.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={isTogglingShare}
                onClick={() => setShowOpenConfirm(false)}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isTogglingShare}
                onClick={() => void updateShareStatus(true)}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {isTogglingShare ? "Opening..." : "Open link"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-5"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="space-y-1.5">
              <h2
                id="delete-dialog-title"
                className="text-lg font-semibold tracking-tight"
              >
                Delete &ldquo;{savedTitle}&rdquo;?
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                This will delete the image, video, and tracking target
                permanently.
              </p>
            </div>

            {deleteError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
              >
                {deleteError}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowConfirm(false)}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDelete}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
