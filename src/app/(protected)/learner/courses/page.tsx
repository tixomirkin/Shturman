import Link from "next/link";

import { getLearnerCourses } from "@/app/(protected)/learner/actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { enrollmentStatusLabel } from "@/lib/lms/labels";

export default async function LearnerCoursesPage() {
  const courses = await getLearnerCourses();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Мои курсы</h1>
        <p className="text-sm text-muted-foreground">Чтение лекций и прохождение тестов.</p>
      </div>

      {courses.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            У вас пока нет назначенных активных курсов.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {courses.map((course) => (
            <Link key={course.enrollmentId} href={`/learner/courses/${course.courseId}`} className="block">
              <Card className="h-full border-border/70 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-2">
                      <CardTitle className="text-lg">{course.courseTitle}</CardTitle>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant={course.progressPercent >= 100 ? "default" : "secondary"}>
                          {course.progressPercent}%
                        </Badge>
                        <Badge variant={course.enrollmentStatus === "completed" ? "outline" : "secondary"}>
                          {enrollmentStatusLabel(course.enrollmentStatus)}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{course.courseDescription ?? "Без описания"}</p>
                </CardHeader>
                <CardContent className="pt-0 text-sm text-muted-foreground">
                  {course.enrollmentStatus === "completed"
                    ? "Курс завершен и остается доступным для повторного просмотра."
                    : "Продолжайте изучение лекций и прохождение тестов."}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
