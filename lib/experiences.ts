export const MIN_TITLE_LENGTH = 1;
export const MAX_TITLE_LENGTH = 80;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MIN_IMAGE_SHORT_SIDE = 800;
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
export const MAX_VIDEO_DURATION_SECONDS = 60;
export const SIGNED_READ_TTL_SECONDS = 60 * 10;

export function formatLimitReachedMessage(capacity: number): string {
  const unit = capacity === 1 ? "experience" : "experiences";
  return `You've used your ${capacity} ${unit}`;
}

export function formatPaiseAsRupees(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export const STORAGE_BUCKETS = {
  images: "images",
  videos: "videos",
  tracking: "tracking",
} as const;

export type ImageExt = "jpg" | "png";

export type ExperienceRow = {
  id: string;
  user_id?: string;
  owner_id?: string;
  title: string;
  image_path: string | null;
  video_path: string | null;
  mind_path: string | null;
  video_width: number | null;
  video_height: number | null;
  status: string;
  share_id?: string | null;
  is_open?: boolean;
  created_at?: string;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

export function verifyRowOwnership(
  row: Record<string, unknown>,
  userId: string,
): boolean {
  const ownerId =
    typeof row.user_id === "string"
      ? row.user_id
      : typeof row.owner_id === "string"
        ? row.owner_id
        : typeof row.creator_id === "string"
          ? row.creator_id
          : null;
  return ownerId === null || ownerId === userId;
}

export function normalizeImageExt(value: unknown): ImageExt | null {
  if (typeof value !== "string") {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  if (
    normalized === "jpg" ||
    normalized === "jpeg" ||
    normalized === "image/jpeg" ||
    normalized === "image/jpg"
  ) {
    return "jpg";
  }
  if (normalized === "png" || normalized === "image/png") {
    return "png";
  }
  return null;
}

export function getImageMimeType(ext: ImageExt): string {
  return ext === "png" ? "image/png" : "image/jpeg";
}

export function validateTitle(
  raw: unknown,
): { ok: true; title: string } | { ok: false; error: string } {
  if (typeof raw !== "string") {
    return { ok: false, error: "Title is required." };
  }
  const trimmed = raw.trim();
  if (trimmed.length < MIN_TITLE_LENGTH) {
    return { ok: false, error: "Please enter a title." };
  }
  if (trimmed.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      error: `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, title: trimmed };
}

export function buildExperiencePaths(
  userId: string,
  experienceId: string,
  imageExt: ImageExt,
) {
  const prefix = `${userId}/${experienceId}`;
  return {
    prefix,
    imagePath: `${prefix}/image.${imageExt}`,
    videoPath: `${prefix}/video.mp4`,
    mindPath: `${prefix}/target.mind`,
  };
}
