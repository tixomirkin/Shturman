import Link from "next/link";

import { getAttemptsForCourseMonitoring, getCourseMonitoring, getStaffCourses } from "@/app/(protected)/staff/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function StaffMonitoringPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>;
}) {
  const { courseId } = await searchParams;
  const courses = await getStaffCourses();
  const summary = await getCourseMonitoring(courseId);
  const selectedCourseId = courseId ?? courses[0]?.id;
  const attempts = selectedCourseId ? await getAttemptsForCourseMonitoring(selectedCourseId) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Мониторинг</h1>
        <p className="text-sm text-muted-foreground">Сводка курса, слушателей и попыток.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Фильтр курса</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-wrap items-center gap-2" action="/staff/monitoring" method="get">
            <select name="courseId" defaultValue={selectedCourseId} className="rounded-md border bg-background px-3 py-2 text-sm">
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

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {summary.map((item) => (
          <Card key={item.courseId}>
            <CardHeader>
              <CardTitle className="text-base">{item.courseTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>Слушателей: {item.learnersCount}</p>
              <p>Завершений: {item.completedEnrollments}</p>
              <p>Средний прогресс: {item.avgProgressPercent}%</p>
              <p>Средний балл: {item.avgFinalScore}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Попытки тестов</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {attempts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Нет попыток для выбранного курса.</p>
          ) : (
            attempts.map((attempt) => (
              <div key={attempt.attemptId} className="rounded-md border p-3 text-sm">
                <p className="font-medium">
                  {attempt.learnerName} - {attempt.testTitle}
                </p>
                <p className="text-muted-foreground mb-1">
                  Попытка #{attempt.attemptNumber} | Статус: {attempt.status} | Балл: {attempt.finalScore ?? "0.00"}
                </p>
                {attempt.status === "submitted" ? (
                  <Link href={`/staff/review/${attempt.attemptId}`} className="text-xs text-primary underline-offset-4 hover:underline">
                    На проверку
                  </Link>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
