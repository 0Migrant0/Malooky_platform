/**
 * Helpers for turning what an admin pastes into a playable video reference.
 *
 * Admins paste whatever they have: a Bunny Stream id, a Bunny embed/player/CDN
 * URL, or a Google Drive share link. The `attachVideo` action stores one short
 * reference string; the video-ticket route turns it back into an embed URL.
 *
 * Stored reference format:
 *   - `drive:<fileId>` for Google Drive
 *   - `<bunnyId>` for Bunny Stream (legacy rows keep this shape)
 */

const RAW_ID = /^[A-Za-z0-9_-]{6,}$/;
/** Google Drive file ids are long; the check keeps short paths out. */
const DRIVE_ID = /^[A-Za-z0-9_-]{20,}$/;
const DRIVE_PREFIX = "drive:";
/** ملف فيديو مرفوع إلى R2: `file:lesson-videos/<lesson>/<lang>-<uuid>.<ext>` */
export const FILE_PREFIX = "file:";
const FILE_KEY = /^[A-Za-z0-9][A-Za-z0-9/_.-]{2,200}$/;

export type VideoSource = { provider: "bunny" | "drive" | "file"; id: string };

/** Path patterns seen across Bunny player/CDN/embed URLs. */
const PATH_PATTERNS: RegExp[] = [
  /\/videos\/([A-Za-z0-9_-]+)/, // .../videos/{id}
  /\/video\/([A-Za-z0-9_-]+)/, // .../video/{id}
  /\/embed\/[A-Za-z0-9_-]+\/([A-Za-z0-9_-]{6,})/, // iframe.mediadelivery.net/embed/{library}/{id}
  /\/embed\/([A-Za-z0-9_-]+)/, // .../embed/{id}
  /\/playlist\/[^/]+\/video\/([A-Za-z0-9_-]+)/, // videojs.bunnycdn.com/playlist/{account}/video/{id}
];

/** Query parameters Bunny players use for the video id. */
const QUERY_KEYS = ["videoId", "videoGuid", "guid"];

/** Hosts whose links are Google Drive files. */
const DRIVE_HOSTS = ["drive.google.com", "docs.google.com", "drive.usercontent.google.com"];

/**
 * Extracts a Bunny video id from a raw id or any common player/CDN URL.
 * Returns null when the input contains no recognizable id.
 */
export function parseBunnyVideoId(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) return RAW_ID.test(value) ? value : null;
  try {
    const url = new URL(value);
    for (const key of QUERY_KEYS) {
      const fromQuery = url.searchParams.get(key);
      if (fromQuery && RAW_ID.test(fromQuery)) return fromQuery;
    }
    for (const pattern of PATH_PATTERNS) {
      const match = url.pathname.match(pattern);
      if (match && RAW_ID.test(match[1])) return match[1];
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Extracts a Google Drive file id from a share, preview, open or download link.
 * Accepts forms like `/file/d/<id>/view`, `/file/d/<id>/preview`,
 * `open?id=<id>`, `uc?id=<id>&export=download`, and `docs.google.com/.../d/<id>`.
 */
export function parseDriveFileId(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (!/^https?:\/\//i.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!DRIVE_HOSTS.includes(host)) return null;
  const fromQuery = url.searchParams.get("id");
  if (fromQuery && DRIVE_ID.test(fromQuery)) return fromQuery;
  const fromPath = url.pathname.match(/\/d\/([A-Za-z0-9_-]{20,})/);
  if (fromPath) return fromPath[1];
  return null;
}

/** Turns any accepted admin input into a video source, or null when unknown. */
export function parseVideoSource(input: unknown): VideoSource | null {
  if (typeof input === "string") {
    const value = input.trim();
    if (value.toLowerCase().startsWith(FILE_PREFIX)) {
      const key = value.slice(FILE_PREFIX.length).trim();
      return FILE_KEY.test(key) && !key.includes("..") ? { provider: "file", id: key } : null;
    }
  }
  const driveId = parseDriveFileId(input);
  if (driveId) return { provider: "drive", id: driveId };
  const bunnyId = parseBunnyVideoId(input);
  if (bunnyId) return { provider: "bunny", id: bunnyId };
  return null;
}

/** Short string stored in `lesson_videos.bunny_video_id`. */
export function encodeVideoRef(source: VideoSource): string {
  if (source.provider === "drive") return `${DRIVE_PREFIX}${source.id}`;
  if (source.provider === "file") return `${FILE_PREFIX}${source.id}`;
  return source.id;
}

/** Reads a stored reference back into a provider plus id. */
export function decodeVideoRef(stored: unknown): VideoSource | null {
  if (typeof stored !== "string") return null;
  const value = stored.trim();
  if (!value) return null;
  if (value.toLowerCase().startsWith(DRIVE_PREFIX)) {
    const id = value.slice(DRIVE_PREFIX.length).trim();
    return DRIVE_ID.test(id) ? { provider: "drive", id } : null;
  }
  if (value.toLowerCase().startsWith(FILE_PREFIX)) {
    const key = value.slice(FILE_PREFIX.length).trim();
    return FILE_KEY.test(key) && !key.includes("..") ? { provider: "file", id: key } : null;
  }
  return RAW_ID.test(value) ? { provider: "bunny", id: value } : null;
}

/** Public embed URL for a Google Drive file (works inside an iframe). */
export function driveEmbedUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/preview`;
}
