"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getImageMimeType,
  MAX_IMAGE_BYTES,
  MAX_TITLE_LENGTH,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_DURATION_SECONDS,
  MIN_IMAGE_SHORT_SIDE,
  normalizeImageExt,
  validateTitle,
  type ImageExt,
} from "@/lib/experiences";
import { compileImageToMindBlob } from "@/lib/mindar-compiler";

type SignedUploadTarget = {
  bucket: string;
  path: string;
  token: string;
  signedUrl: string;
};

type PendingUploadSession = {
  id: string;
  imageExt: ImageExt;
  uploads: {
    image: SignedUploadTarget;
    video: SignedUploadTarget;
    mind: SignedUploadTarget;
  };
};

type Stage = "idle" | "compiling" | "uploading" | "finishing" | "error";

type ImageInfo = {
  file: File;
  ext: ImageExt;
  width: number;
  height: number;
  previewUrl: string;
};

type VideoInfo = {
  file: File;
  width: number;
  height: number;
  duration: number;
  previewUrl: string;
};

function readImageMetadata(file: File): Promise<{
  width: number;
  height: number;
  previewUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const previewUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        previewUrl,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      reject(new Error("Could not read this image file."));
    };
    img.src = previewUrl;
  });
}

function readVideoMetadata(file: File): Promise<{
  width: number;
  height: number;
  duration: number;
  previewUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const previewUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.playsInline = true;
    video.muted = true;

    video.onloadedmetadata = () => {
      resolve({
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration,
        previewUrl,
      });
    };

    video.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      reject(new Error("Could not read this MP4 video file."));
    };

    video.src = previewUrl;
  });
}

function uploadBlobToSignedUrl(
  signedUrl: string,
  blob: Blob,
  fileName: string,
  contentType: string,
  onProgress: (loaded: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(blob.size);
        resolve();
      } else {
        reject(new Error("Storage upload failed. Please try again."));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading file."));
    };

    const formData = new FormData();
    formData.append("cacheControl", "3600");
    formData.append("", new File([blob], fileName, { type: contentType }));
    xhr.send(formData);
  });
}

type UploadClientProps = {
  used: number;
  maxExperiences: number;
};

export function UploadClient({ used, maxExperiences }: UploadClientProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [imageInfo, setImageInfo] = useState<ImageInfo | null>(null);
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);

  const [imageError, setImageError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [limitReachedError, setLimitReachedError] = useState(false);

  const [stage, setStage] = useState<Stage>("idle");
  const [compileProgress, setCompileProgress] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [pendingSession, setPendingSession] =
    useState<PendingUploadSession | null>(null);
  const [compiledMindBlob, setCompiledMindBlob] = useState<Blob | null>(null);
  const [isDeletingPending, setIsDeletingPending] = useState(false);

  const imageUrlRef = useRef<string | null>(null);
  const videoUrlRef = useRef<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const clearDomInputs = () => {
      if (imageInputRef.current) imageInputRef.current.value = "";
      if (videoInputRef.current) videoInputRef.current.value = "";
    };
    clearDomInputs();

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        clearDomInputs();
      }
    };
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    };
  }, []);

  function resetPendingState() {
    setPendingSession(null);
    setCompiledMindBlob(null);
    setCompileProgress(0);
    setUploadProgress(0);
  }

  function clearFormAfterSuccess() {
    if (imageUrlRef.current) {
      URL.revokeObjectURL(imageUrlRef.current);
      imageUrlRef.current = null;
    }
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
    setTitle("");
    setImageInfo(null);
    setVideoInfo(null);
    setImageError(null);
    setVideoError(null);
    setSubmitError(null);
    setLimitReachedError(false);
    resetPendingState();
    setStage("idle");
  }

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    setImageError(null);
    setSubmitError(null);
    setLimitReachedError(false);
    if (stage === "error") setStage("idle");

    const file = e.target.files?.[0];
    if (!file) return;

    const extFromType = file.type ? normalizeImageExt(file.type) : null;
    const extFromName = normalizeImageExt(file.name.split(".").pop() ?? "");
    const ext = file.type ? extFromType : extFromName;

    if (!ext) {
      setImageError("Please choose a JPG or PNG image.");
      e.target.value = "";
      return;
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      setImageError("Image must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }

    try {
      const meta = await readImageMetadata(file);
      const shortSide = Math.min(meta.width, meta.height);
      if (shortSide < MIN_IMAGE_SHORT_SIDE) {
        URL.revokeObjectURL(meta.previewUrl);
        setImageError(
          `Image is too small (${meta.width}x${meta.height} px). Short side must be at least ${MIN_IMAGE_SHORT_SIDE} px.`,
        );
        e.target.value = "";
        return;
      }

      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
      imageUrlRef.current = meta.previewUrl;

      setImageInfo({
        file,
        ext,
        width: meta.width,
        height: meta.height,
        previewUrl: meta.previewUrl,
      });
      setCompiledMindBlob(null);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : "Could not read image.",
      );
      e.target.value = "";
    }
  }

  async function handleVideoChange(e: React.ChangeEvent<HTMLInputElement>) {
    setVideoError(null);
    setSubmitError(null);
    setLimitReachedError(false);
    if (stage === "error") setStage("idle");

    const file = e.target.files?.[0];
    if (!file) return;

    const isMp4 = file.type
      ? file.type === "video/mp4"
      : /\.mp4$/i.test(file.name);

    if (!isMp4) {
      setVideoError("Please choose an MP4 video file.");
      e.target.value = "";
      return;
    }

    if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
      setVideoError("Video must be 30 MB or smaller.");
      e.target.value = "";
      return;
    }

    try {
      const meta = await readVideoMetadata(file);
      if (
        !Number.isFinite(meta.duration) ||
        meta.duration <= 0 ||
        meta.duration > MAX_VIDEO_DURATION_SECONDS
      ) {
        URL.revokeObjectURL(meta.previewUrl);
        setVideoError(
          `Video must be ${MAX_VIDEO_DURATION_SECONDS} seconds or shorter.`,
        );
        e.target.value = "";
        return;
      }

      if (meta.width <= 0 || meta.height <= 0) {
        URL.revokeObjectURL(meta.previewUrl);
        setVideoError("Could not detect video dimensions.");
        e.target.value = "";
        return;
      }

      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = meta.previewUrl;

      setVideoInfo({
        file,
        width: meta.width,
        height: meta.height,
        duration: meta.duration,
        previewUrl: meta.previewUrl,
      });
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : "Could not read video.",
      );
      e.target.value = "";
    }
  }

  async function runUploadPipeline() {
    if (!imageInfo) {
      setSubmitError("Please choose a valid JPG or PNG image.");
      return;
    }
    if (!videoInfo) {
      setSubmitError("Please choose a valid MP4 video.");
      return;
    }

    const titleCheck = validateTitle(title);
    if (!titleCheck.ok) {
      setSubmitError(titleCheck.error);
      return;
    }

    setSubmitError(null);
    setLimitReachedError(false);

    try {
      let session = pendingSession;

      if (!session) {
        setStage("compiling");
        setCompileProgress(0);
        setUploadProgress(0);

        const createRes = await fetch("/api/experiences", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: titleCheck.title,
            imageExt: imageInfo.ext,
            imageSize: imageInfo.file.size,
            imageWidth: imageInfo.width,
            imageHeight: imageInfo.height,
            videoSize: videoInfo.file.size,
            videoDuration: videoInfo.duration,
          }),
        });

        const createData = (await createRes.json().catch(() => ({}))) as {
          code?: string;
          error?: string;
          id?: string;
          imageExt?: ImageExt;
          uploads?: PendingUploadSession["uploads"];
        };

        if (!createRes.ok || !createData.id || !createData.uploads) {
          if (createData.code === "UPLOAD_LIMIT_REACHED") {
            setLimitReachedError(true);
            throw new Error(
              createData.error ??
                "You've reached your plan's experience limit. Upgrade your plan or delete an existing experience.",
            );
          }
          throw new Error(
            createData.error ?? "Could not start upload. Please try again.",
          );
        }

        session = {
          id: createData.id,
          imageExt: createData.imageExt ?? imageInfo.ext,
          uploads: createData.uploads,
        };
        setPendingSession(session);
      }

      let mindBlob = compiledMindBlob;
      if (!mindBlob) {
        setStage("compiling");
        setCompileProgress(0);
        mindBlob = await compileImageToMindBlob(imageInfo.file, (pct) => {
          setCompileProgress(pct);
        });
        setCompiledMindBlob(mindBlob);
      } else {
        setCompileProgress(100);
      }

      setStage("uploading");
      setUploadProgress(0);

      const totalBytes =
        imageInfo.file.size + videoInfo.file.size + mindBlob.size;
      const loadedByFile = { image: 0, video: 0, mind: 0 };

      const updateTotalUploadProgress = () => {
        const loaded =
          loadedByFile.image + loadedByFile.video + loadedByFile.mind;
        const pct =
          totalBytes > 0
            ? Math.min(100, Math.round((loaded / totalBytes) * 100))
            : 100;
        setUploadProgress(pct);
      };

      await Promise.all([
        uploadBlobToSignedUrl(
          session.uploads.image.signedUrl,
          imageInfo.file,
          `image.${session.imageExt}`,
          getImageMimeType(session.imageExt),
          (loaded) => {
            loadedByFile.image = loaded;
            updateTotalUploadProgress();
          },
        ),
        uploadBlobToSignedUrl(
          session.uploads.video.signedUrl,
          videoInfo.file,
          "video.mp4",
          "video/mp4",
          (loaded) => {
            loadedByFile.video = loaded;
            updateTotalUploadProgress();
          },
        ),
        uploadBlobToSignedUrl(
          session.uploads.mind.signedUrl,
          mindBlob,
          "target.mind",
          "application/octet-stream",
          (loaded) => {
            loadedByFile.mind = loaded;
            updateTotalUploadProgress();
          },
        ),
      ]);

      setStage("finishing");
      const finalizeRes = await fetch(
        `/api/experiences/${session.id}/finalize`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageExt: session.imageExt,
            videoWidth: videoInfo.width,
            videoHeight: videoInfo.height,
          }),
        },
      );

      const finalizeData = (await finalizeRes.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!finalizeRes.ok) {
        throw new Error(
          finalizeData.error ??
            "Could not finish saving your experience. Please retry.",
        );
      }

      clearFormAfterSuccess();
      router.push(`/experience/${session.id}`);
      router.refresh();
    } catch (err) {
      setStage("error");
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Something went wrong during upload.",
      );
    }
  }

  async function handleDeletePending() {
    if (!pendingSession) {
      resetPendingState();
      setStage("idle");
      setSubmitError(null);
    setLimitReachedError(false);
      return;
    }

    setIsDeletingPending(true);
    setSubmitError(null);
    setLimitReachedError(false);
    try {
      const res = await fetch(`/api/experiences/${pendingSession.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setSubmitError(data.error ?? "Could not delete pending item.");
        setIsDeletingPending(false);
        return;
      }
      resetPendingState();
      setStage("idle");
    } catch {
      setSubmitError("Network error while deleting pending item.");
    } finally {
      setIsDeletingPending(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runUploadPipeline();
  }

  const isBusy =
    stage === "compiling" || stage === "uploading" || stage === "finishing";

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-5 py-4">
          <Link
            href="/home"
            className="text-sm font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            &larr; Back to library
          </Link>
          <span className="text-sm font-semibold tracking-tight">Alive</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              New AR experience
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Choose a printed image target and an MP4 video to play on top of it.
            </p>
          </div>
          <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            {used} of {maxExperiences} used
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <label
              htmlFor="title"
              className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Title
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={MAX_TITLE_LENGTH}
              required
              disabled={isBusy || Boolean(pendingSession)}
              placeholder="e.g. Birthday card"
              className="mt-2 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-base text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-zinc-950 focus:ring-2 focus:ring-zinc-950/10 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300 dark:focus:ring-zinc-300/15"
            />
          </section>

          <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <label
                htmlFor="image-file"
                className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                Target image
              </label>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                JPG or PNG, max 5 MB, short side at least 800 px.
              </p>
            </div>

            <input
              ref={imageInputRef}
              id="image-file"
              type="file"
              accept="image/jpeg,image/png,.jpg,.jpeg,.png"
              onChange={handleImageChange}
              disabled={isBusy || Boolean(pendingSession)}
              className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-950 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-zinc-800 disabled:opacity-60 dark:text-zinc-300 dark:file:bg-white dark:file:text-zinc-950 dark:hover:file:bg-zinc-200"
            />

            {imageError && (
              <p
                role="alert"
                className="text-xs font-medium text-red-600 dark:text-red-400"
              >
                {imageError}
              </p>
            )}

            {imageInfo && (
              <div className="space-y-2 pt-1">
                <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageInfo.previewUrl}
                    alt="Target image preview"
                    className="max-h-64 w-full object-contain"
                  />
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {imageInfo.width} &times; {imageInfo.height} px &middot;{" "}
                  {(imageInfo.file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <label
                htmlFor="video-file"
                className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                Overlay video
              </label>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                MP4 only, max 30 MB, max 60 seconds.
              </p>
            </div>

            <input
              ref={videoInputRef}
              id="video-file"
              type="file"
              accept="video/mp4,.mp4"
              onChange={handleVideoChange}
              disabled={isBusy || Boolean(pendingSession)}
              className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-950 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-zinc-800 disabled:opacity-60 dark:text-zinc-300 dark:file:bg-white dark:file:text-zinc-950 dark:hover:file:bg-zinc-200"
            />

            {videoError && (
              <p
                role="alert"
                className="text-xs font-medium text-red-600 dark:text-red-400"
              >
                {videoError}
              </p>
            )}

            {videoInfo && (
              <div className="space-y-2 pt-1">
                <div className="overflow-hidden rounded-xl border border-zinc-200 bg-black dark:border-zinc-800">
                  <video
                    src={videoInfo.previewUrl}
                    controls
                    playsInline
                    className="max-h-64 w-full"
                  />
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {videoInfo.width} &times; {videoInfo.height} px &middot;{" "}
                  {videoInfo.duration.toFixed(1)}s &middot;{" "}
                  {(videoInfo.file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
            )}
          </section>

          {isBusy && (
            <section
              aria-live="polite"
              className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>
                    {stage === "compiling"
                      ? "1. Compiling image target..."
                      : "1. Image target compiled"}
                  </span>
                  <span>
                    {stage === "compiling" ? `${compileProgress}%` : "100%"}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-zinc-950 transition-all duration-150 dark:bg-white"
                    style={{
                      width: `${stage === "compiling" ? compileProgress : 100}%`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>
                    {stage === "uploading"
                      ? "2. Uploading files..."
                      : stage === "finishing"
                        ? "2. Files uploaded"
                        : "2. Waiting to upload"}
                  </span>
                  <span>
                    {stage === "finishing" ? "100%" : `${uploadProgress}%`}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-zinc-950 transition-all duration-150 dark:bg-white"
                    style={{
                      width: `${stage === "finishing" ? 100 : uploadProgress}%`,
                    }}
                  />
                </div>
              </div>

              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                {stage === "finishing"
                  ? "3. Finishing and verifying upload..."
                  : "3. Waiting to finish"}
              </p>
            </section>
          )}

          {submitError && (
            <div
              role="alert"
              className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
            >
              <p>{submitError}</p>
              {limitReachedError && (
                <div>
                  <Link
                    href="/pricing"
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-zinc-950 px-3.5 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    Upgrade
                  </Link>
                </div>
              )}
              {pendingSession && (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={isBusy || isDeletingPending}
                    onClick={() => void runUploadPipeline()}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-zinc-950 px-3.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    Retry upload
                  </button>
                  <button
                    type="button"
                    disabled={isBusy || isDeletingPending}
                    onClick={handleDeletePending}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-red-300 bg-white px-3.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-zinc-950 dark:text-red-300 dark:hover:bg-red-950"
                  >
                    {isDeletingPending ? "Deleting..." : "Delete pending item"}
                  </button>
                </div>
              )}
            </div>
          )}

          {!pendingSession && (
            <button
              type="submit"
              disabled={isBusy || !imageInfo || !videoInfo || !title.trim()}
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-zinc-950 px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {isBusy ? "Working..." : "Compile & upload"}
            </button>
          )}
        </form>
      </main>
    </div>
  );
}
