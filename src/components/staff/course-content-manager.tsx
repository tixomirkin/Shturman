"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  assignTeacher,
  enrollLearner,
  moveCourseContentBlock,
  searchAssignableUsersForAdmin,
  unenrollLearner,
  updateCourse,
  upsertLecture,
  upsertTest,
} from "@/app/(protected)/staff/actions";
import { MarkdownEditor } from "@/components/forms/markdown-editor";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { courseStatusLabel, enrollmentStatusLabel } from "@/lib/lms/labels";
import type { CourseContentBlock } from "@/lib/lms/types";

type CourseData = {
  id: string;
  title: string;
  description: string | null;
  status: "draft" | "published" | "archived";
};

type AssignableUser = {
  id: string;
  fullName: string;
  email: string;
};

function AssignableUserSearch({
  title,
  placeholder,
  selectedUserId,
  onSelect,
  query,
  setQuery,
  options,
  isSearching,
}: {
  title: string;
  placeholder: string;
  selectedUserId: string;
  onSelect: (id: string) => void;
  query: string;
  setQuery: (value: string) => void;
  options: AssignableUser[];
  isSearching: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label>{title}</Label>
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute left-2 top-2.5 size-4" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="pl-8"
          placeholder={placeholder}
        />
      </div>
      <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-2">
        {isSearching ? (
          <p className="text-xs text-muted-foreground">Поиск...</p>
        ) : options.length === 0 ? (
          <p className="text-xs text-muted-foreground">Подходящие пользователи не найдены.</p>
        ) : (
          options.map((user) => {
            const selected = user.id === selectedUserId;

            return (
              <button
                key={user.id}
                type="button"
                className={`w-full rounded-md border px-2 py-1 text-left text-sm transition-colors ${
                  selected
                    ? "border-primary bg-primary/10 text-primary"
                    : "hover:bg-muted/60"
                }`}
                onClick={() => onSelect(user.id)}
              >
                <p className="font-medium">{user.fullName}</p>
                <p className="text-xs text-muted-foreground">{user.email}</p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export function CourseContentManager({
  course,
  contentBlocks,
  teachers,
  learners,
  canManageAssignments,
}: {
  course: CourseData;
  contentBlocks: CourseContentBlock[];
  teachers: { id: string; fullName: string; email: string; avatarUrl?: string | null }[];
  learners: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl?: string | null;
    status: "active" | "completed" | "removed" | string;
  }[];
  canManageAssignments: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [teachersOpen, setTeachersOpen] = useState(false);
  const [learnersOpen, setLearnersOpen] = useState(false);
  const [addLectureOpen, setAddLectureOpen] = useState(false);
  const [addTestOpen, setAddTestOpen] = useState(false);

  const [testMarkdown, setTestMarkdown] = useState("");

  const [teacherQuery, setTeacherQuery] = useState("");
  const [learnerQuery, setLearnerQuery] = useState("");
  const [teacherOptions, setTeacherOptions] = useState<AssignableUser[]>([]);
  const [learnerOptions, setLearnerOptions] = useState<AssignableUser[]>([]);
  const [currentLearners, setCurrentLearners] = useState(learners);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedLearnerId, setSelectedLearnerId] = useState("");
  const [isTeacherSearchPending, setIsTeacherSearchPending] = useState(false);
  const [isLearnerSearchPending, setIsLearnerSearchPending] = useState(false);

  function onSuccess(message: string, close?: () => void) {
    toast.success(message);
    close?.();
    router.refresh();
  }

  function onError(message: string) {
    toast.error(message);
  }

  useEffect(() => {
    setCurrentLearners(learners);
  }, [learners]);

  useEffect(() => {
    if (!teachersOpen || !canManageAssignments) {
      return;
    }

    let isDisposed = false;
    const timeoutId = setTimeout(async () => {
      setIsTeacherSearchPending(true);

      try {
        const result = await searchAssignableUsersForAdmin({
          courseId: course.id,
          roleScope: "teacher",
          query: teacherQuery,
          limit: 20,
        });

        if (!isDisposed) {
          setTeacherOptions(result);
        }
      } finally {
        if (!isDisposed) {
          setIsTeacherSearchPending(false);
        }
      }
    }, 250);

    return () => {
      isDisposed = true;
      clearTimeout(timeoutId);
    };
  }, [canManageAssignments, course.id, teacherQuery, teachersOpen]);

  useEffect(() => {
    if (!learnersOpen || !canManageAssignments) {
      return;
    }

    let isDisposed = false;
    const timeoutId = setTimeout(async () => {
      setIsLearnerSearchPending(true);

      try {
        const result = await searchAssignableUsersForAdmin({
          courseId: course.id,
          roleScope: "learner",
          query: learnerQuery,
          limit: 20,
        });

        if (!isDisposed) {
          setLearnerOptions(result);
        }
      } finally {
        if (!isDisposed) {
          setIsLearnerSearchPending(false);
        }
      }
    }, 250);

    return () => {
      isDisposed = true;
      clearTimeout(timeoutId);
    };
  }, [canManageAssignments, course.id, learnerQuery, learnersOpen]);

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

          {canManageAssignments ? (
            <Dialog
              open={teachersOpen}
              onOpenChange={(open) => {
                setTeachersOpen(open);

                if (!open) {
                  setSelectedTeacherId("");
                  setTeacherQuery("");
                  setTeacherOptions([]);
                }
              }}
            >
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
                      <div key={teacher.id} className="flex items-center gap-3 rounded-xl border border-border/70 p-3">
                        <UserAvatar
                          fullName={teacher.fullName}
                          avatarUrl={teacher.avatarUrl}
                          className="size-10 rounded-xl"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{teacher.fullName}</p>
                          <p className="truncate text-xs text-muted-foreground">{teacher.email}</p>
                        </div>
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
                    <input type="hidden" name="teacherId" value={selectedTeacherId} />
                    <AssignableUserSearch
                      title="Поиск преподавателя"
                      placeholder="Введите ФИО или email"
                      selectedUserId={selectedTeacherId}
                      onSelect={setSelectedTeacherId}
                      query={teacherQuery}
                      setQuery={setTeacherQuery}
                      options={teacherOptions}
                      isSearching={isTeacherSearchPending}
                    />
                    <Button type="submit" className="w-full" disabled={isPending || !selectedTeacherId}>
                      Назначить
                    </Button>
                  </form>
                </div>
              </DialogContent>
            </Dialog>
          ) : null}

          {canManageAssignments ? (
            <Dialog
              open={learnersOpen}
              onOpenChange={(open) => {
                setLearnersOpen(open);

                if (!open) {
                  setSelectedLearnerId("");
                  setLearnerQuery("");
                  setLearnerOptions([]);
                }
              }}
            >
              <DialogTrigger asChild>
                <Button variant="outline">Слушатели</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Слушатели курса</DialogTitle>
                  <DialogDescription>Управляйте текущими участниками курса и добавляйте новых слушателей.</DialogDescription>
                </DialogHeader>
                <div className="space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">Текущие слушатели</p>
                      <Badge variant="secondary">{currentLearners.length}</Badge>
                    </div>
                    <div className="space-y-2">
                      {currentLearners.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-sm text-muted-foreground">
                          На курс пока никто не зачислен.
                        </div>
                      ) : (
                        currentLearners.map((learner) => (
                          <div
                            key={learner.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 p-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <UserAvatar
                                fullName={learner.fullName}
                                avatarUrl={learner.avatarUrl}
                                className="size-11 rounded-xl"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-medium">{learner.fullName}</p>
                                <p className="truncate text-xs text-muted-foreground">{learner.email}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={learner.status === "completed" ? "outline" : "secondary"}>
                                {enrollmentStatusLabel(learner.status)}
                              </Badge>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="rounded-xl"
                                disabled={isPending}
                                onClick={() => {
                                  startTransition(async () => {
                                    const result = await unenrollLearner(course.id, learner.id);

                                    if (!result.ok) {
                                      onError(result.message);
                                      return;
                                    }

                                    setCurrentLearners((items) => items.filter((item) => item.id !== learner.id));
                                    setLearnerOptions((items) => [
                                      { id: learner.id, fullName: learner.fullName, email: learner.email },
                                      ...items.filter((item) => item.id !== learner.id),
                                    ]);
                                    setSelectedLearnerId("");
                                    setLearnerQuery("");
                                    toast.success(result.message);
                                    router.refresh();
                                  });
                                }}
                              >
                                Удалить
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <form
                    className="space-y-3 rounded-2xl border border-border/70 bg-background/70 p-4"
                    action={(formData) => {
                      startTransition(async () => {
                        const learnerId = String(formData.get("learnerId") ?? "");
                        const selectedLearner = learnerOptions.find((item) => item.id === learnerId);
                        const result = await enrollLearner(course.id, learnerId);

                        if (!result.ok) {
                          onError(result.message);
                          return;
                        }

                        if (selectedLearner) {
                          setCurrentLearners((items) => [
                            ...items,
                            { ...selectedLearner, avatarUrl: null, status: "active" },
                          ]);
                          setLearnerOptions((items) => items.filter((item) => item.id !== selectedLearner.id));
                        }

                        setSelectedLearnerId("");
                        setLearnerQuery("");
                        toast.success(result.message);
                        router.refresh();
                      });
                    }}
                  >
                    <input type="hidden" name="learnerId" value={selectedLearnerId} />
                    <AssignableUserSearch
                      title="Поиск слушателя"
                      placeholder="Введите ФИО или email"
                      selectedUserId={selectedLearnerId}
                      onSelect={setSelectedLearnerId}
                      query={learnerQuery}
                      setQuery={setLearnerQuery}
                      options={learnerOptions}
                      isSearching={isLearnerSearchPending}
                    />
                    <Button type="submit" className="w-full rounded-xl" disabled={isPending || !selectedLearnerId}>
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
                        markdownContent: "",
                        publicationStatus: "draft",
                      });

                      if (result.ok && result.lectureId) {
                        toast.success(result.message);
                        setAddLectureOpen(false);
                        router.push(`/staff/courses/${course.id}/lectures/${result.lectureId}`);
                      } else {
                        onError(result.message || "Не удалось создать лекцию");
                      }
                    });
                  }}
                >
                  <Input name="title" placeholder="Название лекции" required />
                  <div className="space-y-2">
                    <Label htmlFor="summary">Краткое описание</Label>
                    <textarea
                      id="summary"
                      name="summary"
                      rows={4}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                    />
                  </div>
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
                        maxAttempts: Number(formData.get("maxAttempts") ?? 1),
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
                  <Input name="maxAttempts" type="number" min={1} defaultValue={1} />
                  <div>
                    <Label className="mb-2 block">Инструкции (Markdown)</Label>
                    <MarkdownEditor value={testMarkdown} onChange={setTestMarkdown} height={180} />
                  </div>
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
                    <p className="text-xs text-muted-foreground">
                      {block.type === "lecture"
                        ? block.publicationStatus === "published"
                          ? "Опубликован"
                          : block.publicationStatus === "archived"
                            ? "Архив"
                            : "Черновик"
                        : block.isPublished
                          ? "Опубликован"
                          : "Черновик"}
                    </p>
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
