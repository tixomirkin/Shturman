import { getCourseTestsForStaff, upsertQuestion, upsertTest } from "@/app/(protected)/staff/actions";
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
        <p className="text-sm text-muted-foreground">Управление тестами и вопросами.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Создать тест</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 md:grid-cols-3"
            action={async (formData) => {
              "use server";

              await upsertTest({
                courseId,
                title: String(formData.get("title") ?? ""),
                description: String(formData.get("description") ?? ""),
                instructionsMarkdown: String(formData.get("instructionsMarkdown") ?? ""),
                orderIndex: Number(formData.get("orderIndex") ?? 1),
                maxAttempts: Number(formData.get("maxAttempts") ?? 1),
                gradingMode: String(formData.get("gradingMode") ?? "automatic") as
                  | "automatic"
                  | "semi_automatic"
                  | "manual",
                openQuestionCheckMode: String(formData.get("openQuestionCheckMode") ?? "teacher") as "ai" | "teacher",
                isPublished: formData.get("isPublished") === "on",
              });
            }}
          >
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="title">Название</Label>
              <Input id="title" name="title" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="orderIndex">Порядок</Label>
              <Input id="orderIndex" name="orderIndex" type="number" min={1} defaultValue={1} required />
            </div>
            <div className="space-y-2 md:col-span-3">
              <Label htmlFor="description">Описание</Label>
              <Input id="description" name="description" />
            </div>
            <div className="space-y-2 md:col-span-3">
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
            <div className="space-y-2">
              <Label htmlFor="gradingMode">Режим оценки</Label>
              <select id="gradingMode" name="gradingMode" className="w-full rounded-md border bg-background px-3 py-2 text-sm">
                <option value="automatic">automatic</option>
                <option value="semi_automatic">semi_automatic</option>
                <option value="manual">manual</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="openQuestionCheckMode">Проверка open_text</Label>
              <select
                id="openQuestionCheckMode"
                name="openQuestionCheckMode"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                defaultValue="teacher"
              >
                <option value="teacher">teacher</option>
                <option value="ai">ai</option>
              </select>
            </div>
            <div className="md:col-span-3 flex items-center gap-2">
              <input id="isPublished" name="isPublished" type="checkbox" />
              <Label htmlFor="isPublished">Опубликовать</Label>
            </div>
            <div className="md:col-span-3">
              <Button type="submit">Сохранить тест</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Добавить вопрос</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-3"
            action={async (formData) => {
              "use server";

              await upsertQuestion({
                testId: String(formData.get("testId") ?? ""),
                type: String(formData.get("type") ?? "single_choice") as
                  | "single_choice"
                  | "multiple_choice"
                  | "ordering"
                  | "open_text"
                  | "one_word",
                prompt: String(formData.get("prompt") ?? ""),
                points: Number(formData.get("points") ?? 1),
                orderIndex: Number(formData.get("orderIndex") ?? 1),
                optionsJson: String(formData.get("optionsJson") ?? ""),
                acceptedAnswersJson: String(formData.get("acceptedAnswersJson") ?? ""),
              });
            }}
          >
            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="testId">Test ID</Label>
                <Input id="testId" name="testId" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Тип</Label>
                <select id="type" name="type" className="w-full rounded-md border bg-background px-3 py-2 text-sm">
                  <option value="single_choice">single_choice</option>
                  <option value="multiple_choice">multiple_choice</option>
                  <option value="ordering">ordering</option>
                  <option value="open_text">open_text</option>
                  <option value="one_word">one_word</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="orderIndex">Порядок</Label>
                <Input id="orderIndex" name="orderIndex" type="number" min={1} defaultValue={1} />
              </div>
              <div className="space-y-2 md:col-span-3">
                <Label htmlFor="prompt">Вопрос</Label>
                <Input id="prompt" name="prompt" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="points">Баллы</Label>
                <Input id="points" name="points" type="number" min={0} step="0.5" defaultValue={1} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="optionsJson">Options JSON (для single/multiple/ordering)</Label>
                <Input id="optionsJson" name="optionsJson" placeholder='[{"label":"A","isCorrect":true}]' />
              </div>
              <div className="space-y-2 md:col-span-3">
                <Label htmlFor="acceptedAnswersJson">Accepted answers JSON (для one_word/open_text)</Label>
                <Input id="acceptedAnswersJson" name="acceptedAnswersJson" placeholder='["answer1","answer2"]' />
              </div>
            </div>
            <Button type="submit" variant="outline">
              Добавить вопрос
            </Button>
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
            <CardContent className="text-sm text-muted-foreground">
              id: {test.id} | {test.gradingMode} | попытки: {test.maxAttempts} | {test.isPublished ? "published" : "draft"}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
