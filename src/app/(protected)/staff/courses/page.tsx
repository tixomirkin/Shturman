import Link from "next/link";

import { getStaffCourses } from "@/app/(protected)/staff/actions";
import { CreateCourseDialog } from "@/components/staff/create-course-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStaffUser } from "@/lib/lms/guards";
import { courseStatusLabel } from "@/lib/lms/labels";
import { isAdmin } from "@/lib/lms/permissions";

export default async function StaffCoursesPage() {
  const user = await requireStaffUser();
  const courses = await getStaffCourses();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Курсы</h1>
          <p className="text-sm text-muted-foreground">Управление контентом и назначениями.</p>
        </div>
        {isAdmin(user) ? <CreateCourseDialog /> : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {courses.map((course) => (
          <Link key={course.id} href={`/staff/courses/${course.id}`} className="block">
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">{course.title}</CardTitle>
                  <Badge variant="secondary">{courseStatusLabel(course.status)}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{course.description ?? "Без описания"}</p>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                <p>Слушателей: {course.learnersCount}</p>
                <p>Преподавателей: {course.teachersCount}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
