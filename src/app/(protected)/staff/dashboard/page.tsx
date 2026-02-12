import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCourseMonitoring, getStaffCourses } from "@/app/(protected)/staff/actions";
import { requireStaffUser } from "@/lib/lms/guards";

export default async function StaffDashboardPage() {
  await requireStaffUser();
  const courses = await getStaffCourses();
  const monitoring = await getCourseMonitoring();

  const learnersTotal = monitoring.reduce((acc, item) => acc + item.learnersCount, 0);
  const completedTotal = monitoring.reduce((acc, item) => acc + item.completedEnrollments, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Staff Dashboard</h1>
        <p className="text-sm text-muted-foreground">Сводная картина по курсам и прогрессу.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Курсы в доступе</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{courses.length}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Слушатели</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{learnersTotal}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Завершенные зачисления</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{completedTotal}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Курсы</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {monitoring.map((item) => (
            <div key={item.courseId} className="rounded-md border p-3 text-sm">
              <p className="font-medium">{item.courseTitle}</p>
              <p className="text-muted-foreground">
                Прогресс: {item.avgProgressPercent}% | Средний балл: {item.avgFinalScore}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
