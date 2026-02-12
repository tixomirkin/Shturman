import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { getLearnerLectureDetails, markLectureProgress } from "@/app/(protected)/learner/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function LearnerLecturePage({
  params,
}: {
  params: Promise<{ courseId: string; lectureId: string }>;
}) {
  const { courseId, lectureId } = await params;
  const data = await getLearnerLectureDetails(courseId, lectureId);

  if (!data) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{data.lecture.title}</h1>
          <p className="text-sm text-muted-foreground">{data.lecture.summary ?? "Без описания"}</p>
        </div>
        <Badge variant="secondary">Прогресс: {data.lecture.progressPercent}%</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Содержание лекции</CardTitle>
        </CardHeader>
        <CardContent className="max-w-none space-y-3 text-sm leading-6 [&_a]:text-primary [&_a]:underline [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-medium [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:border [&_pre]:bg-muted/40 [&_pre]:p-3">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.lecture.markdownContent}</ReactMarkdown>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <form
          action={async () => {
            "use server";
            await markLectureProgress(lectureId, "in_progress", Math.max(data.lecture.progressPercent, 30));
          }}
        >
          <Button type="submit" variant="outline">
            Отметить в процессе
          </Button>
        </form>
        <form
          action={async () => {
            "use server";
            await markLectureProgress(lectureId, "completed", 100);
          }}
        >
          <Button type="submit">Отметить завершенной</Button>
        </form>
        <Button asChild variant="outline">
          <Link href={`/learner/courses/${courseId}`}>Назад к курсу</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Тесты по курсу</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.relatedTests.map((test) => (
            <div key={test.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
              <span>{test.title}</span>
              <Button asChild size="sm" variant="outline">
                <Link href={`/learner/tests/${test.id}`}>Открыть тест</Link>
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
