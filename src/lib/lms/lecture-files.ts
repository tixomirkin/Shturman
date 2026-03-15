import path from "node:path";

export const LECTURE_FILES_ROOT = path.join(process.cwd(), "uploads", "lecture-files");
export const LECTURE_FILE_MAX_SIZE_BYTES = 20 * 1024 * 1024;

export function sanitizeLectureFileName(fileName: string) {
  return fileName
    .normalize("NFKD")
    .replace(/[^\w.\-()\sа-яё]/gi, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 180) || "file";
}

export function getLectureFileStorageKey(lectureId: string, fileName: string) {
  return path.posix.join(lectureId, fileName);
}

export function resolveLectureFilePath(storageKey: string) {
  const absolutePath = path.resolve(LECTURE_FILES_ROOT, ...storageKey.split("/"));

  if (!absolutePath.startsWith(`${LECTURE_FILES_ROOT}${path.sep}`) && absolutePath !== LECTURE_FILES_ROOT) {
    throw new Error("Invalid lecture file path");
  }

  return absolutePath;
}

export function formatFileSize(sizeBytes: number | null) {
  if (!sizeBytes || sizeBytes <= 0) {
    return "Размер неизвестен";
  }

  if (sizeBytes < 1024) {
    return `${sizeBytes} Б`;
  }

  const units = ["КБ", "МБ", "ГБ"];
  let value = sizeBytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}
