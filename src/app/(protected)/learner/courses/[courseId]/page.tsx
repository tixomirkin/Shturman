import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getLearnerCourseDetails, startTestAttempt } from "@/app/(protected)/learner/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { enrollmentStatusLabel } from "@/lib/lms/labels";

export default async function LearnerCourseDetailsPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const course = await getLearnerCourseDetails(courseId);

  if (!course) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{course.courseTitle}</h1>
          <Badge variant={course.enrollmentStatus === "completed" ? "outline" : "secondary"}>
            {enrollmentStatusLabel(course.enrollmentStatus)}
          </Badge>
          <Badge variant={course.progressPercent >= 100 ? "default" : "secondary"}>
            {course.progressPercent}%
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">{course.courseDescription ?? "Описание не заполнено"}</p>
        {course.enrollmentStatus === "completed" ? (
          <p className="text-sm text-muted-foreground">
            Курс завершен. Материалы и результаты остаются доступными для просмотра.
          </p>
        ) : null}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Содержание курса</h2>
        {course.contentBlocks.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-sm text-muted-foreground">Опубликованных блоков пока нет.</CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {course.contentBlocks.map((block) => {
              if (block.type === "lecture") {
                return (
                  <Link
                    key={`lecture-${block.id}`}
                    href={`/learner/courses/${course.courseId}/lectures/${block.id}`}
                    className="block"
                  >
                    <Card className="border-border/70 transition-colors hover:border-primary/40">
                      <CardHeader>
                        <div className="flex items-center justify-between gap-3">
                          <CardTitle className="text-base">
                            #{block.orderIndex} [Лекция] {block.title}
                          </CardTitle>
                          <Badge variant="secondary">{block.progressPercent}%</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{block.summary ?? "Без описания"}</p>
                      </CardHeader>
                    </Card>
                  </Link>
                );
              }

              return (
                <Card key={`test-${block.id}`} className="relative border-border/70">
                  <Link
                    href={`/learner/tests/${block.id}`}
                    aria-label={`Открыть тест ${block.title}`}
                    className="absolute inset-0 rounded-lg"
                  />
                  <CardHeader className="relative z-10 pointer-events-none">
                    <CardTitle className="text-base">
                      #{block.orderIndex} [Тест] {block.title}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">{block.description ?? "Без описания"}</p>
                  </CardHeader>
                  <CardContent className="relative z-10 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
                    <p className="text-sm text-muted-foreground">
                      Попытки: {block.attemptsUsed}/{block.maxAttempts}
                    </p>
                    <div className="pointer-events-auto">
                      {block.canStartAttempt ? (
                        <form
                          action={async () => {
                            "use server";
                            const createdAttempt = await startTestAttempt(block.id);

                            if (createdAttempt.attemptId) {
                              redirect(`/learner/tests/${block.id}?attemptId=${createdAttempt.attemptId}`);
                            }
                          }}
                        >
                          <Button type="submit" size="sm">
                            Начать попытку
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
