export type UserRole = "learner" | "teacher" | "admin";

export type LearnerCourseCard = {
  enrollmentId: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  courseDescription: string | null;
  progressPercent: number;
  enrollmentStatus: "active" | "completed" | "removed";
};

export type LectureFileItem = {
  id: string;
  fileName: string;
  sizeBytes: number | null;
  mimeType: string | null;
  createdAt: Date;
};

export type LearnerLecture = {
  id: string;
  title: string;
  summary: string | null;
  markdownContent: string;
  orderIndex: number;
  estimatedMinutes: number | null;
  isPublished: boolean;
  progressStatus: "not_started" | "in_progress" | "completed";
  progressPercent: number;
  files: LectureFileItem[];
};

export type LearnerTestSummary = {
  id: string;
  title: string;
  description: string | null;
  maxAttempts: number;
  attemptsUsed: number;
  canStartAttempt: boolean;
};

export type LearnerCourseContentBlock =
  | {
      id: string;
      type: "lecture";
      orderIndex: number;
      title: string;
      summary: string | null;
      progressStatus: "not_started" | "in_progress" | "completed";
      progressPercent: number;
    }
  | {
      id: string;
      type: "test";
      orderIndex: number;
      title: string;
      description: string | null;
      maxAttempts: number;
      attemptsUsed: number;
      canStartAttempt: boolean;
    };

export type LearnerNextBlock = {
  id: string;
  type: "lecture" | "test";
  title: string;
  href: string;
};

export type LearnerCourseDetails = {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  courseDescription: string | null;
  enrollmentStatus: "active" | "completed" | "removed";
  progressPercent: number;
  contentBlocks: LearnerCourseContentBlock[];
};

export type StaffCourseCard = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: "draft" | "published" | "archived";
  learnersCount: number;
  teachersCount: number;
};

export type MonitoringCourseSummary = {
  courseId: string;
  courseTitle: string;
  learnersCount: number;
  completedEnrollments: number;
  avgProgressPercent: number;
  avgFinalScore: number;
};

export type CoursePerformanceColumn = {
  id: string;
  title: string;
  type: "lecture" | "test";
  orderIndex: number;
};

export type CoursePerformanceLearnerRow = {
  learnerId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  enrollmentStatus: "active" | "completed" | "removed";
  progressPercent: number;
  averageScore: number | null;
  lectureStatuses: Record<string, "not_started" | "in_progress" | "completed">;
  testStatuses: Record<string, "not_started" | "submitted" | "failed" | "passed">;
};

export type CoursePerformanceReport = {
  courseId: string;
  courseTitle: string;
  learnersCount: number;
  completedEnrollments: number;
  avgProgressPercent: number;
  avgFinalScore: number;
  columns: CoursePerformanceColumn[];
  learners: CoursePerformanceLearnerRow[];
};

export type ActionResult = {
  ok: boolean;
  message: string;
};

export type CourseContentBlock = {
  id: string;
  type: "lecture" | "test";
  orderIndex: number;
  title: string;
  isPublished: boolean;
  publicationStatus: "draft" | "published" | "archived" | null;
  updatedAt: Date;
};
