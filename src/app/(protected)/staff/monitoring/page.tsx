import { CheckCircle2, CircleDotDashed, Clock3, XCircle } from "lucide-react";

import { getCoursePerformanceReport, getStaffCourses } from "@/app/(protected)/staff/actions";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { enrollmentStatusLabel } from "@/lib/lms/labels";

function LectureStatusBadge({
  status,
}: {
  status: "not_started" | "in_progress" | "completed";
}) {
  if (status === "completed") {
    return (
      <Badge className="gap-1 whitespace-nowrap">
        <CheckCircle2 className="size-3.5" />
        Пройдено
      </Badge>
    );
  }

  if (status === "in_progress") {
    return (
      <Badge variant="secondary" className="gap-1 whitespace-nowrap">
        <Clock3 className="size-3.5" />
        В процессе
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="gap-1 whitespace-nowrap">
      <CircleDotDashed className="size-3.5" />
      Не начато
    </Badge>
  );
}

function TestStatusBadge({
  status,
}: {
  status: "not_started" | "submitted" | "failed" | "passed";
}) {
  if (status === "passed") {
    return (
      <Badge className="gap-1 whitespace-nowrap">
        <CheckCircle2 className="size-3.5" />
        Пройден
      </Badge>
    );
  }

  if (status === "submitted") {
    return (
      <Badge variant="secondary" className="gap-1 whitespace-nowrap">
        <Clock3 className="size-3.5" />
        На проверке
      </Badge>
    );
  }

  if (status === "failed") {
    return (
      <Badge variant="destructive" className="gap-1 whitespace-nowrap">
        <XCircle className="size-3.5" />
        Не пройден
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="gap-1 whitespace-nowrap">
      <CircleDotDashed className="size-3.5" />
      Не начинал
    </Badge>
  );
}

export default async function StaffMonitoringPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>;
}) {
  const { courseId } = await searchParams;
  const courses = await getStaffCourses();
  const selectedCourseId = courseId ?? courses[0]?.id;
  const report = await getCoursePerformanceReport(selectedCourseId);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Успеваемость</h1>
        <p className="text-sm text-muted-foreground">
          Выберите курс и просмотрите прогресс по лекциям и тестам для всех слушателей.
        </p>
      </div>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle>Фильтр курса</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-wrap items-center gap-3" action="/staff/monitoring" method="get">
            <select
              name="courseId"
              defaultValue={selectedCourseId}
              className="min-w-64 rounded-xl border bg-background px-3 py-2 text-sm"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
            <button type="submit" className="rounded-xl border px-4 py-2 text-sm font-medium">
              Показать
            </button>
          </form>
        </CardContent>
      </Card>

      {!report ? (
        <Card className="border-border/70">
          <CardContent className="pt-6 text-sm text-muted-foreground">
            Доступных курсов для отображения пока нет.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Слушателей</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">{report.learnersCount}</CardContent>
            </Card>
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Завершили курс</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">{report.completedEnrollments}</CardContent>
            </Card>
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Средний прогресс</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">{report.avgProgressPercent}%</CardContent>
            </Card>
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Средний балл</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">{report.avgFinalScore}</CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden border-border/70">
            <CardHeader className="border-b border-border/60">
              <CardTitle>{report.courseTitle}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {report.learners.length === 0 ? (
                <div className="px-6 py-10 text-sm text-muted-foreground">На курсе пока нет активных слушателей.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full border-separate border-spacing-0 text-sm">
                    <thead>
                      <tr className="bg-muted/35">
                        <th className="sticky left-0 z-10 min-w-80 border-b border-r border-border/60 bg-muted/55 px-4 py-3 text-left font-medium">
                          Слушатель
                        </th>
                        {report.columns.map((column) => (
                          <th
                            key={`${column.type}-${column.id}`}
                            className="min-w-44 border-b border-border/60 px-4 py-3 text-left font-medium"
                          >
                            <div className="space-y-1">
                              <Badge variant="outline" className="rounded-md">
                                {column.type === "lecture" ? "Лекция" : "Тест"}
                              </Badge>
                              <p className="line-clamp-2">{column.title}</p>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.learners.map((learner) => (
                        <tr key={learner.learnerId} className="align-top">
                          <td className="sticky left-0 z-10 border-b border-r border-border/60 bg-background px-4 py-4">
                            <div className="flex min-w-0 items-start gap-3">
                              <UserAvatar
                                fullName={learner.fullName}
                                avatarUrl={learner.avatarUrl}
                                className="size-11 rounded-xl"
                              />
                              <div className="min-w-0 space-y-2">
                                <div>
                                  <p className="truncate font-medium">{learner.fullName}</p>
                                  <p className="truncate text-xs text-muted-foreground">{learner.email}</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <Badge variant={learner.enrollmentStatus === "completed" ? "outline" : "secondary"}>
                                    {enrollmentStatusLabel(learner.enrollmentStatus)}
                                  </Badge>
                                  <Badge variant="secondary">{learner.progressPercent}%</Badge>
                                  <Badge variant="outline">
                                    Балл: {learner.averageScore !== null ? learner.averageScore.toFixed(2) : "—"}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          </td>
                          {report.columns.map((column) => (
                            <td key={`${learner.learnerId}-${column.id}`} className="border-b border-border/60 px-4 py-4">
                              {column.type === "lecture" ? (
                                <LectureStatusBadge status={learner.lectureStatuses[column.id] ?? "not_started"} />
                              ) : (
                                <TestStatusBadge status={learner.testStatuses[column.id] ?? "not_started"} />
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
