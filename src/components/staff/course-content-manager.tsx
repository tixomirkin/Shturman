"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  assignTeacher,
  enrollLearner,
  moveCourseContentBlock,
  updateCourse,
  upsertLecture,
  upsertTest,
} from "@/app/(protected)/staff/actions";
import { MarkdownEditor } from "@/components/forms/markdown-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { courseStatusLabel } from "@/lib/lms/labels";
import type { CourseContentBlock } from "@/lib/lms/types";

type CourseData = {
  id: string;
  title: string;
  description: string | null;
  status: "draft" | "published" | "archived";
};

type UserBrief = {
  id: string;
  fullName: string;
  email: string;
  role: string | null;
};

export function CourseContentManager({
  course,
  contentBlocks,
  teachers,
  learners,
  assignable,
}: {
  course: CourseData;
  contentBlocks: CourseContentBlock[];
  teachers: { id: string; fullName: string; email: string }[];
  learners: { id: string; fullName: string; email: string; status: string }[];
  assignable: { teachers: UserBrief[]; learners: UserBrief[] } | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [teachersOpen, setTeachersOpen] = useState(false);
  const [learnersOpen, setLearnersOpen] = useState(false);
  const [addLectureOpen, setAddLectureOpen] = useState(false);
  const [addTestOpen, setAddTestOpen] = useState(false);

  const [lectureMarkdown, setLectureMarkdown] = useState("");
  const [testMarkdown, setTestMarkdown] = useState("");

  function onSuccess(message: string, close?: () => void) {
    toast.success(message);
    close?.();
    router.refresh();
  }

  function onError(message: string) {
    toast.error(message);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{course.title}</h1>
          <p className="text-sm text-muted-foreground">{course.description ?? "Описание отсутствует"}</p>
          <Badge variant="secondary">{courseStatusLabel(course.status)}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">Параметры курса</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Параметры курса</DialogTitle>
                <DialogDescription>Измените базовые настройки курса.</DialogDescription>
              </DialogHeader>
              <form
                className="space-y-3"
                action={(formData) => {
                  startTransition(async () => {
                    const result = await updateCourse({
                      courseId: course.id,
                      title: String(formData.get("title") ?? ""),
                      description: String(formData.get("description") ?? ""),
                      status: String(formData.get("status") ?? "draft") as
                        | "draft"
                        | "published"
                        | "archived",
                    });

                    if (result.ok) {
                      onSuccess(result.message, () => setSettingsOpen(false));
                    } else {
                      onError(result.message);
                    }
                  });
                }}
              >
                <div className="space-y-2">
                  <Label htmlFor="title">Название</Label>
                  <Input id="title" name="title" defaultValue={course.title} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Описание</Label>
                  <Input id="description" name="description" defaultValue={course.description ?? ""} />
                </div>
                <div className="space-y-2">
                  <Label>Статус</Label>
                  <Select defaultValue={course.status} name="status">
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Черновик</SelectItem>
                      <SelectItem value="published">Опубликован</SelectItem>
                      <SelectItem value="archived">Архив</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full" disabled={isPending}>
                  Сохранить
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          {assignable ? (
            <Dialog open={teachersOpen} onOpenChange={setTeachersOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">Преподаватели</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Преподаватели курса</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-2 text-sm">
                    {teachers.map((teacher) => (
                      <div key={teacher.id} className="rounded-md border p-2">
                        {teacher.fullName} ({teacher.email})
                      </div>
                    ))}
                  </div>
                  <form
                    className="space-y-2"
                    action={(formData) => {
                      startTransition(async () => {
                        const result = await assignTeacher(course.id, String(formData.get("teacherId") ?? ""));

                        if (result.ok) {
                          onSuccess(result.message, () => setTeachersOpen(false));
                        } else {
                          onError(result.message);
                        }
                      });
                    }}
                  >
                    <Select name="teacherId">
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Выберите преподавателя" />
                      </SelectTrigger>
                      <SelectContent>
                        {assignable.teachers.map((teacher) => (
                          <SelectItem key={`${teacher.id}-${teacher.role ?? "none"}`} value={teacher.id}>
                            {teacher.fullName} ({teacher.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="submit" className="w-full" disabled={isPending}>
                      Назначить
                    </Button>
                  </form>
                </div>
              </DialogContent>
            </Dialog>
          ) : null}

          {assignable ? (
            <Dialog open={learnersOpen} onOpenChange={setLearnersOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">Слушатели</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Слушатели курса</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-2 text-sm">
                    {learners.map((learner) => (
                      <div key={learner.id} className="rounded-md border p-2">
                        {learner.fullName} ({learner.email})
                      </div>
                    ))}
                  </div>

                  <form
                    className="space-y-2"
                    action={(formData) => {
                      startTransition(async () => {
                        const result = await enrollLearner(course.id, String(formData.get("learnerId") ?? ""));

                        if (result.ok) {
                          onSuccess(result.message, () => setLearnersOpen(false));
                        } else {
                          onError(result.message);
                        }
                      });
                    }}
                  >
                    <Select name="learnerId">
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Выберите слушателя" />
                      </SelectTrigger>
                      <SelectContent>
                        {assignable.learners.map((learner) => (
                          <SelectItem key={`${learner.id}-${learner.role ?? "none"}`} value={learner.id}>
                            {learner.fullName} ({learner.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="submit" className="w-full" disabled={isPending}>
                      Зачислить
                    </Button>
                  </form>
                </div>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle>Содержание курса</CardTitle>
            <p className="text-sm text-muted-foreground">Последовательный список лекций и тестов.</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={addLectureOpen} onOpenChange={setAddLectureOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Plus className="size-4" />
                  Лекция
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Добавить лекцию</DialogTitle>
                </DialogHeader>
                <form
                  className="space-y-3"
                  action={(formData) => {
                    startTransition(async () => {
                      const result = await upsertLecture({
                        courseId: course.id,
                        title: String(formData.get("title") ?? ""),
                        summary: String(formData.get("summary") ?? ""),
                        markdownContent: lectureMarkdown,
                        orderIndex: Number(formData.get("orderIndex") ?? 1),
                        estimatedMinutes: Number(formData.get("estimatedMinutes") ?? 0),
                        isPublished: formData.get("isPublished") === "on",
                        attachmentName: String(formData.get("attachmentName") ?? ""),
                        attachmentUrl: String(formData.get("attachmentUrl") ?? ""),
                      });

                      if (result.ok) {
                        setLectureMarkdown("");
                        onSuccess(result.message, () => setAddLectureOpen(false));
                      } else {
                        onError(result.message);
                      }
                    });
                  }}
                >
                  <Input name="title" placeholder="Название лекции" required />
                  <Input name="summary" placeholder="Краткое описание" />
                  <Input name="orderIndex" type="number" min={1} defaultValue={1} />
                  <Input name="estimatedMinutes" type="number" min={1} placeholder="Длительность (мин)" />
                  <div>
                    <Label className="mb-2 block">Контент лекции (Markdown)</Label>
                    <MarkdownEditor value={lectureMarkdown} onChange={setLectureMarkdown} height={220} />
                  </div>
                  <div className="flex items-center gap-2">
                    <input id="isLecturePublished" name="isPublished" type="checkbox" />
                    <Label htmlFor="isLecturePublished">Опубликована</Label>
                  </div>
                  <Input name="attachmentName" placeholder="Имя файла (опционально)" />
                  <Input name="attachmentUrl" placeholder="URL файла (опционально)" />
                  <Button type="submit" className="w-full" disabled={isPending}>
                    Добавить лекцию
                  </Button>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog open={addTestOpen} onOpenChange={setAddTestOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Plus className="size-4" />
                  Тест
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Добавить тест</DialogTitle>
                </DialogHeader>
                <form
                  className="space-y-3"
                  action={(formData) => {
                    startTransition(async () => {
                      const result = await upsertTest({
                        courseId: course.id,
                        title: String(formData.get("title") ?? ""),
                        description: String(formData.get("description") ?? ""),
                        instructionsMarkdown: testMarkdown,
                        orderIndex: Number(formData.get("orderIndex") ?? 1),
                        maxAttempts: Number(formData.get("maxAttempts") ?? 1),
                        gradingMode: String(formData.get("gradingMode") ?? "automatic") as
                          | "automatic"
                          | "semi_automatic"
                          | "manual",
                        openQuestionCheckMode: String(formData.get("openQuestionCheckMode") ?? "teacher") as
                          | "ai"
                          | "teacher",
                        isPublished: formData.get("isPublished") === "on",
                      });

                      if (result.ok) {
                        setTestMarkdown("");
                        onSuccess(result.message, () => setAddTestOpen(false));
                      } else {
                        onError(result.message);
                      }
                    });
                  }}
                >
                  <Input name="title" placeholder="Название теста" required />
                  <Input name="description" placeholder="Описание" />
                  <Input name="orderIndex" type="number" min={1} defaultValue={1} />
                  <Input name="maxAttempts" type="number" min={1} defaultValue={1} />
                  <div>
                    <Label className="mb-2 block">Инструкции (Markdown)</Label>
                    <MarkdownEditor value={testMarkdown} onChange={setTestMarkdown} height={180} />
                  </div>
                  <Select name="gradingMode" defaultValue="automatic">
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="automatic">Автоматический</SelectItem>
                      <SelectItem value="semi_automatic">Полуавтоматический</SelectItem>
                      <SelectItem value="manual">Ручной</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select name="openQuestionCheckMode" defaultValue="teacher">
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="teacher">Преподаватель</SelectItem>
                      <SelectItem value="ai">ИИ</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <input id="isTestPublished" name="isPublished" type="checkbox" />
                    <Label htmlFor="isTestPublished">Опубликован</Label>
                  </div>
                  <Button type="submit" className="w-full" disabled={isPending}>
                    Добавить тест
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {contentBlocks.length === 0 ? (
            <p className="text-sm text-muted-foreground">Контент пока не добавлен.</p>
          ) : (
            contentBlocks.map((block) => {
              const editHref =
                block.type === "lecture"
                  ? `/staff/courses/${course.id}/lectures/${block.id}`
                  : `/staff/courses/${course.id}/tests/${block.id}`;

              return (
                <div key={`${block.type}-${block.id}`} className="flex items-center justify-between rounded-md border p-3">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      #{block.orderIndex} [{block.type === "lecture" ? "Лекция" : "Тест"}] {block.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{block.isPublished ? "Опубликован" : "Черновик"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="icon-sm"
                      variant="outline"
                      onClick={() => {
                        startTransition(async () => {
                          const result = await moveCourseContentBlock({
                            courseId: course.id,
                            blockId: block.id,
                            type: block.type,
                            direction: "up",
                          });

                          if (result.ok) {
                            router.refresh();
                          } else {
                            onError(result.message);
                          }
                        });
                      }}
                      disabled={isPending}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="outline"
                      onClick={() => {
                        startTransition(async () => {
                          const result = await moveCourseContentBlock({
                            courseId: course.id,
                            blockId: block.id,
                            type: block.type,
                            direction: "down",
                          });

                          if (result.ok) {
                            router.refresh();
                          } else {
                            onError(result.message);
                          }
                        });
                      }}
                      disabled={isPending}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={editHref}>Редактировать</Link>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
