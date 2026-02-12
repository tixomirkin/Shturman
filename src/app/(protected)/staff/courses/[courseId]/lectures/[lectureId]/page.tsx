import Link from "next/link";
import { notFound } from "next/navigation";

import { getLectureByIdForStaff, upsertLecture } from "@/app/(protected)/staff/actions";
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
              orderIndex: lecture.orderIndex,
              estimatedMinutes: lecture.estimatedMinutes ?? 1,
              isPublished: lecture.isPublished,
              attachmentName: "",
              attachmentUrl: "",
            }}
            action={async (formData) => {
              "use server";

              await upsertLecture({
                courseId,
                lectureId,
                title: String(formData.get("title") ?? ""),
                summary: String(formData.get("summary") ?? ""),
                markdownContent: String(formData.get("markdownContent") ?? ""),
                orderIndex: Number(formData.get("orderIndex") ?? 1),
                estimatedMinutes: Number(formData.get("estimatedMinutes") ?? 0),
                isPublished: formData.get("isPublished") === "on",
                attachmentName: String(formData.get("attachmentName") ?? ""),
                attachmentUrl: String(formData.get("attachmentUrl") ?? ""),
              });
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
