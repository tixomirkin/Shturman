import { notFound } from "next/navigation";

import {
  getAssignableUsersForAdmin,
  getCourseByIdForStaff,
  getCourseContentTimeline,
} from "@/app/(protected)/staff/actions";
import { CourseContentManager } from "@/components/staff/course-content-manager";
import { requireStaffUser } from "@/lib/lms/guards";
import { isAdmin } from "@/lib/lms/permissions";

export default async function StaffCourseDetailsPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const user = await requireStaffUser();
  const data = await getCourseByIdForStaff(courseId);

  if (!data) {
    notFound();
  }

  const [assignable, contentBlocks] = await Promise.all([
    isAdmin(user) ? getAssignableUsersForAdmin() : Promise.resolve(null),
    getCourseContentTimeline(courseId),
  ]);

  return (
    <CourseContentManager
      course={{
        id: data.course.id,
        title: data.course.title,
        description: data.course.description,
        status: data.course.status,
      }}
      contentBlocks={contentBlocks}
      teachers={data.teachers}
      learners={data.learners}
      assignable={assignable}
    />
  );
}
