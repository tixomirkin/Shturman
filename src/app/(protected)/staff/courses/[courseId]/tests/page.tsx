import Link from "next/link";

import { getCourseTestsForStaff, upsertTest } from "@/app/(protected)/staff/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default async function StaffCourseTestsPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const tests = await getCourseTestsForStaff(courseId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Тесты курса</h1>
        <p className="text-sm text-muted-foreground">Создание и редактирование тестов.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Создать тест</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 md:grid-cols-2"
            action={async (formData) => {
              "use server";

              await upsertTest({
                courseId,
                title: String(formData.get("title") ?? ""),
                description: String(formData.get("description") ?? ""),
                instructionsMarkdown: String(formData.get("instructionsMarkdown") ?? ""),
                maxAttempts: Number(formData.get("maxAttempts") ?? 1),
                isPublished: formData.get("isPublished") === "on",
              });
            }}
          >
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="title">Название</Label>
              <Input id="title" name="title" required />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="description">Описание</Label>
              <Input id="description" name="description" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="instructionsMarkdown">Инструкции (Markdown)</Label>
              <textarea
                id="instructionsMarkdown"
                name="instructionsMarkdown"
                rows={4}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxAttempts">Макс. попыток</Label>
              <Input id="maxAttempts" name="maxAttempts" type="number" min={1} defaultValue={1} />
            </div>
            <div className="flex items-center gap-2 pt-8">
              <input id="isPublished" name="isPublished" type="checkbox" />
              <Label htmlFor="isPublished">Опубликовать сразу</Label>
            </div>
            <div className="md:col-span-2">
              <Button type="submit">Создать тест</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3">
        {tests.map((test) => (
          <Card key={test.id}>
            <CardHeader>
              <CardTitle className="text-base">
                #{test.orderIndex} {test.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <p>
                Попытки: {test.maxAttempts} | {test.isPublished ? "published" : "draft"}
              </p>
              <Button asChild size="sm" variant="outline">
                <Link href={`/staff/courses/${courseId}/tests/${test.id}`}>Открыть редактор</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
