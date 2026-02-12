import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { markLectureProgress, getLearnerCourseDetails, startTestAttempt } from "@/app/(protected)/learner/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
        <h1 className="text-2xl font-semibold">{course.courseTitle}</h1>
        <p className="text-sm text-muted-foreground">{course.courseDescription ?? "Описание не заполнено"}</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Лекции</h2>
        {course.lectures.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-sm text-muted-foreground">Опубликованных лекций пока нет.</CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {course.lectures.map((lecture) => (
              <Card key={lecture.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-base">{lecture.title}</CardTitle>
                    <Badge variant="secondary">{lecture.progressPercent}%</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{lecture.summary ?? "Без описания"}</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/learner/courses/${course.courseId}/lectures/${lecture.id}`}>Открыть лекцию</Link>
                    </Button>
                    <form
                      action={async () => {
                        "use server";
                        await markLectureProgress(lecture.id, "completed", 100);
                      }}
                    >
                      <Button type="submit" size="sm">
                        Отметить завершенной
                      </Button>
                    </form>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Тесты</h2>
        {course.tests.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-sm text-muted-foreground">Опубликованных тестов пока нет.</CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {course.tests.map((test) => (
              <Card key={test.id}>
                <CardHeader>
                  <CardTitle className="text-base">{test.title}</CardTitle>
                  <p className="text-xs text-muted-foreground">{test.description ?? "Без описания"}</p>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">
                    Попытки: {test.attemptsUsed}/{test.maxAttempts}
                  </p>
                  <div className="flex gap-2">
                    <Link href={`/learner/tests/${test.id}`} className="text-sm text-primary underline-offset-4 hover:underline">
                      Открыть тест
                    </Link>
                    {test.canStartAttempt ? (
                      <form
                        action={async () => {
                          "use server";
                          const createdAttempt = await startTestAttempt(test.id);

                          if (createdAttempt.attemptId) {
                            redirect(`/learner/tests/${test.id}?attemptId=${createdAttempt.attemptId}`);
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
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
