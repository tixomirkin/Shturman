import Link from "next/link";
import { notFound } from "next/navigation";

import {
  deleteLectureFile,
  getLectureByIdForStaff,
  uploadLectureFile,
  upsertLecture,
} from "@/app/(protected)/staff/actions";
import { LectureFilesManager } from "@/components/staff/lecture-files-manager";
import { LectureEditorForm } from "@/components/staff/lecture-editor-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function LectureEditPage({
  params,
}: {
  params: Promise<{ courseId: string; lectureId: string }>;
}) {
  const { courseId, lectureId } = await params;
  const lecture = await getLectureByIdForStaff(courseId, lectureId);

  if (!lecture) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Редактирование лекции</h1>
        <Button asChild variant="outline">
          <Link href={`/staff/courses/${courseId}`}>Назад к курсу</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{lecture.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <LectureEditorForm
            defaults={{
              title: lecture.title,
              summary: lecture.summary ?? "",
              markdownContent: lecture.markdownContent,
              estimatedMinutes: lecture.estimatedMinutes ?? 1,
              publicationStatus: lecture.publicationStatus,
            }}
            action={async (formData) => {
              "use server";

              const result = await upsertLecture({
                courseId,
                lectureId,
                title: String(formData.get("title") ?? ""),
                summary: String(formData.get("summary") ?? ""),
                markdownContent: String(formData.get("markdownContent") ?? ""),
                estimatedMinutes: Number(formData.get("estimatedMinutes") ?? 0),
                publicationStatus: String(formData.get("publicationStatus") ?? "draft") as
                  | "draft"
                  | "published"
                  | "archived",
              });

              if (!result.ok) {
                throw new Error(result.message);
              }
            }}
          />
        </CardContent>
      </Card>

      <LectureFilesManager
        files={lecture.files}
        uploadAction={async (formData) => {
          "use server";

          const result = await uploadLectureFile(courseId, lectureId, formData);

          if (!result.ok) {
            throw new Error(result.message);
          }
        }}
        deleteAction={async (fileId) => {
          "use server";

          const result = await deleteLectureFile(courseId, lectureId, fileId);

          if (!result.ok) {
            throw new Error(result.message);
          }
        }}
      />
    </div>
  );
}
