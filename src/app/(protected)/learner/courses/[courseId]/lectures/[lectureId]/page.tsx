import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { getLearnerLectureDetails, markLectureProgress } from "@/app/(protected)/learner/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFileSize } from "@/lib/lms/lecture-files";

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{data.lecture.title}</h1>
          <p className="text-sm text-muted-foreground">{data.lecture.summary ?? "Без описания"}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">Прогресс: {data.lecture.progressPercent}%</Badge>
          <Button asChild variant="outline" size="icon" aria-label="Назад к курсу">
            <Link href={`/learner/courses/${courseId}`}>
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Содержание лекции</CardTitle>
        </CardHeader>
        <CardContent className="max-w-none space-y-3 text-sm leading-6 [&_a]:text-primary [&_a]:underline [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-medium [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:border [&_pre]:bg-muted/40 [&_pre]:p-3">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.lecture.markdownContent}</ReactMarkdown>
        </CardContent>
      </Card>

      {data.lecture.files.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Файлы лекции</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.lecture.files.map((file) => (
              <div
                key={file.id}
                className="flex flex-col gap-3 rounded-lg border p-3 md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <p className="font-medium">{file.fileName}</p>
                  <p className="text-sm text-muted-foreground">{formatFileSize(file.sizeBytes)}</p>
                </div>
                <Button asChild variant="outline">
                  <a href={`/api/lecture-files/${file.id}`}>Скачать файл</a>
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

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
        {data.nextBlock ? (
          <Button asChild>
            <Link href={data.nextBlock.href}>
              Следующий блок
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
