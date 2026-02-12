import Link from "next/link";
import { notFound } from "next/navigation";

import { getTestByIdForStaff, upsertTest } from "@/app/(protected)/staff/actions";
import { TestEditorForm } from "@/components/staff/test-editor-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function TestEditPage({
  params,
}: {
  params: Promise<{ courseId: string; testId: string }>;
}) {
  const { courseId, testId } = await params;
  const test = await getTestByIdForStaff(courseId, testId);

  if (!test) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Редактирование теста</h1>
        <Button asChild variant="outline">
          <Link href={`/staff/courses/${courseId}`}>Назад к курсу</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{test.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <TestEditorForm
            defaults={{
              title: test.title,
              description: test.description ?? "",
              instructionsMarkdown: test.instructionsMarkdown ?? "",
              orderIndex: test.orderIndex,
              maxAttempts: test.maxAttempts,
              gradingMode: test.gradingMode,
              openQuestionCheckMode: test.openQuestionCheckMode,
              isPublished: test.isPublished,
            }}
            action={async (formData) => {
              "use server";

              await upsertTest({
                courseId,
                testId,
                title: String(formData.get("title") ?? ""),
                description: String(formData.get("description") ?? ""),
                instructionsMarkdown: String(formData.get("instructionsMarkdown") ?? ""),
                orderIndex: Number(formData.get("orderIndex") ?? 1),
                maxAttempts: Number(formData.get("maxAttempts") ?? 1),
                gradingMode: String(formData.get("gradingMode") ?? "automatic") as
                  | "automatic"
                  | "semi_automatic"
                  | "manual",
                openQuestionCheckMode: String(formData.get("openQuestionCheckMode") ?? "teacher") as
                  | "ai"
                  | "teacher",
                isPublished: formData.get("isPublished") === "on",
              });
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
