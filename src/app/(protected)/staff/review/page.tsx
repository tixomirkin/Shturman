import Link from "next/link";

import { getStaffCourses, getSubmittedAttemptsForReview } from "@/app/(protected)/staff/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function StaffReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>;
}) {
  const { courseId } = await searchParams;
  const [courses, attempts] = await Promise.all([
    getStaffCourses(),
    getSubmittedAttemptsForReview(courseId),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Проверка ответов</h1>
        <p className="text-sm text-muted-foreground">Очередь попыток со статусом submitted.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Фильтр курса</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-wrap items-center gap-2" action="/staff/review" method="get">
            <select name="courseId" defaultValue={courseId} className="rounded-md border bg-background px-3 py-2 text-sm">
              <option value="">Все курсы</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
            <button type="submit" className="rounded-md border px-3 py-2 text-sm">
              Применить
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Попытки на проверке</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {attempts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Нет попыток для проверки.</p>
          ) : (
            attempts.map((attempt) => (
              <div key={attempt.attemptId} className="rounded-md border p-3 text-sm">
                <p className="font-medium">
                  {attempt.learnerName} — {attempt.testTitle}
                </p>
                <p className="text-muted-foreground mb-1">
                  Попытка #{attempt.attemptNumber} | Статус: {attempt.status}
                </p>
                <Link href={`/staff/review/${attempt.attemptId}`} className="text-primary underline-offset-4 hover:underline">
                  Открыть проверку
                </Link>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
