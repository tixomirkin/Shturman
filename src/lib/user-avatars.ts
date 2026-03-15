import path from "node:path";

export const AVATAR_UPLOADS_ROOT = path.join(process.cwd(), "uploads", "avatars");
export const AVATAR_MAX_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export function sanitizeAvatarFileName(fileName: string) {
  return (
    fileName
      .normalize("NFKD")
      .replace(/[^\w.\-()\sа-яё]/gi, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 180) || "avatar"
  );
}

export function getAvatarStorageKey(userId: string, fileName: string) {
  return path.posix.join(userId, fileName);
}

export function resolveAvatarPath(storageKey: string) {
  const absolutePath = path.resolve(AVATAR_UPLOADS_ROOT, ...storageKey.split("/"));

  if (!absolutePath.startsWith(`${AVATAR_UPLOADS_ROOT}${path.sep}`) && absolutePath !== AVATAR_UPLOADS_ROOT) {
    throw new Error("Invalid avatar path");
  }

  return absolutePath;
}

export function getAvatarContentType(storageKey: string) {
  const extension = path.extname(storageKey).toLowerCase();

  switch (extension) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    default:
      return "application/octet-stream";
  }
}
