import Link from "next/link";
import { notFound } from "next/navigation";

import { getTestByIdForStaff, getTestQuestionsForStaff, upsertTest } from "@/app/(protected)/staff/actions";
import { QuestionBuilder } from "@/components/staff/question-builder";
import { TestEditorForm } from "@/components/staff/test-editor-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function TestEditPage({
  params,
}: {
  params: Promise<{ courseId: string; testId: string }>;
}) {
  const { courseId, testId } = await params;
  const [test, questions] = await Promise.all([
    getTestByIdForStaff(courseId, testId),
    getTestQuestionsForStaff(testId),
  ]);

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
              maxAttempts: test.maxAttempts,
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
                maxAttempts: Number(formData.get("maxAttempts") ?? 1),
                isPublished: formData.get("isPublished") === "on",
              });
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Вопросы теста</CardTitle>
        </CardHeader>
        <CardContent>
          <QuestionBuilder testId={test.id} initialQuestions={questions} />
        </CardContent>
      </Card>
    </div>
  );
}
