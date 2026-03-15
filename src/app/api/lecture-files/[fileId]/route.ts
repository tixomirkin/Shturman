import { readFile } from "node:fs/promises";

import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { courseEnrollments, courseTeachers, lectureFiles, lectures } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import { isAdmin, isLearner, isTeacher } from "@/lib/lms/permissions";
import { resolveLectureFilePath } from "@/lib/lms/lecture-files";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await params;
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ ok: false, message: "Требуется авторизация" }, { status: 401 });
  }

  const file = await db
    .select({
      id: lectureFiles.id,
      fileName: lectureFiles.fileName,
      fileUrl: lectureFiles.fileUrl,
      mimeType: lectureFiles.mimeType,
      lectureId: lectureFiles.lectureId,
      courseId: lectures.courseId,
      publicationStatus: lectures.publicationStatus,
    })
    .from(lectureFiles)
    .innerJoin(lectures, eq(lectures.id, lectureFiles.lectureId))
    .where(eq(lectureFiles.id, fileId))
    .limit(1);

  const data = file[0];

  if (!data) {
    return NextResponse.json({ ok: false, message: "Файл не найден" }, { status: 404 });
  }

  let canDownload = false;

  if (isAdmin(user)) {
    canDownload = true;
  } else if (isTeacher(user)) {
    const assignment = await db.query.courseTeachers.findFirst({
      where: and(eq(courseTeachers.courseId, data.courseId), eq(courseTeachers.teacherId, user.id)),
    });

    canDownload = Boolean(assignment);
  } else if (isLearner(user) && data.publicationStatus === "published") {
    const enrollment = await db.query.courseEnrollments.findFirst({
      where: and(eq(courseEnrollments.courseId, data.courseId), eq(courseEnrollments.learnerId, user.id)),
    });

    canDownload = Boolean(enrollment);
  }

  if (!canDownload) {
    return NextResponse.json({ ok: false, message: "Недостаточно прав для скачивания файла" }, { status: 403 });
  }

  if (/^https?:\/\//i.test(data.fileUrl)) {
    return NextResponse.redirect(data.fileUrl);
  }

  try {
    const buffer = await readFile(resolveLectureFilePath(data.fileUrl));

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "content-type": data.mimeType ?? "application/octet-stream",
        "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(data.fileName)}`,
        "cache-control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ ok: false, message: "Файл недоступен на сервере" }, { status: 404 });
  }
}
