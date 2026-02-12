import { getCourseLecturesForStaff, upsertLecture } from "@/app/(protected)/staff/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default async function StaffCourseLecturesPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const lectures = await getCourseLecturesForStaff(courseId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Лекции курса</h1>
        <p className="text-sm text-muted-foreground">Markdown + URL вложений.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Добавить лекцию</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-3"
            action={async (formData) => {
              "use server";

              await upsertLecture({
                courseId,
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
          >
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="title">Заголовок</Label>
                <Input id="title" name="title" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="orderIndex">Порядок</Label>
                <Input id="orderIndex" name="orderIndex" type="number" defaultValue={1} min={1} required />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="summary">Краткое описание</Label>
                <Input id="summary" name="summary" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="markdownContent">Markdown</Label>
                <textarea
                  id="markdownContent"
                  name="markdownContent"
                  rows={8}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="estimatedMinutes">Длительность, мин</Label>
                <Input id="estimatedMinutes" name="estimatedMinutes" type="number" min={1} />
              </div>
              <div className="flex items-center gap-2 pt-8">
                <input id="isPublished" name="isPublished" type="checkbox" />
                <Label htmlFor="isPublished">Опубликовано</Label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="attachmentName">Имя файла</Label>
                <Input id="attachmentName" name="attachmentName" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="attachmentUrl">URL файла</Label>
                <Input id="attachmentUrl" name="attachmentUrl" />
              </div>
            </div>
            <Button type="submit">Сохранить лекцию</Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3">
        {lectures.map((lecture) => (
          <Card key={lecture.id}>
            <CardHeader>
              <CardTitle className="text-base">#{lecture.orderIndex} {lecture.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {lecture.summary ?? "Без описания"} | {lecture.isPublished ? "published" : "draft"}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
