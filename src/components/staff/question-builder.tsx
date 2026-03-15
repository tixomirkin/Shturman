"use client";

import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  deleteQuestion,
  reorderQuestion,
  upsertQuestion,
} from "@/app/(protected)/staff/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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

type QuestionType = "single_choice" | "multiple_choice" | "ordering" | "number" | "one_word" | "open_text";
type CheckMode = "simple" | "ai" | "manual";

type EditableQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  points: number;
  orderIndex: number;
  checkMode: CheckMode;
  acceptedAnswers: string[];
  caseSensitive: boolean;
  aiRubric: string | null;
  numberTolerance: number | null;
  options: { id: string; label: string; isCorrect: boolean; orderIndex: number }[];
};

type FormState = {
  id?: string;
  type: QuestionType;
  prompt: string;
  points: number;
  checkMode: CheckMode;
  options: { label: string; isCorrect: boolean }[];
  acceptedAnswersText: string;
  caseSensitive: boolean;
  aiRubric: string;
  numberTolerance: string;
};

function buildDefaultForm(): FormState {
  return {
    type: "single_choice",
    prompt: "",
    points: 1,
    checkMode: "simple",
    options: [
      { label: "", isCorrect: true },
      { label: "", isCorrect: false },
    ],
    acceptedAnswersText: "",
    caseSensitive: false,
    aiRubric: "",
    numberTolerance: "0",
  };
}

function formFromQuestion(question: EditableQuestion): FormState {
  return {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    points: question.points,
    checkMode: question.checkMode,
    options: question.options.map((option) => ({ label: option.label, isCorrect: option.isCorrect })),
    acceptedAnswersText: question.acceptedAnswers.join(", "),
    caseSensitive: question.caseSensitive,
    aiRubric: question.aiRubric ?? "",
    numberTolerance: question.numberTolerance === null ? "0" : String(question.numberTolerance),
  };
}

function isTextualType(type: QuestionType) {
  return type === "number" || type === "one_word" || type === "open_text";
}

export function QuestionBuilder({
  testId,
  initialQuestions,
}: {
  testId: string;
  initialQuestions: EditableQuestion[];
}) {
  const router = useRouter();
  const [questions, setQuestions] = useState<EditableQuestion[]>(initialQuestions);
  const [form, setForm] = useState<FormState>(buildDefaultForm());
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [isDialogOpen, setDialogOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const nextOrder = useMemo(() => (questions.length ? Math.max(...questions.map((q) => q.orderIndex)) + 1 : 1), [questions]);

  function openCreateDialog() {
    setEditingQuestionId(null);
    setForm(buildDefaultForm());
    setDialogOpen(true);
  }

  function openEditDialog(question: EditableQuestion) {
    setEditingQuestionId(question.id);
    setForm(formFromQuestion(question));
    setDialogOpen(true);
  }

  function addOption() {
    setForm((prev) => ({
      ...prev,
      options: [...prev.options, { label: "", isCorrect: false }],
    }));
  }

  function removeOption(index: number) {
    setForm((prev) => ({
      ...prev,
      options: prev.options.filter((_, idx) => idx !== index),
    }));
  }

  function moveOption(index: number, direction: "up" | "down") {
    setForm((prev) => {
      const target = direction === "up" ? index - 1 : index + 1;

      if (target < 0 || target >= prev.options.length) {
        return prev;
      }

      const options = [...prev.options];
      const temp = options[index];
      options[index] = options[target];
      options[target] = temp;

      return { ...prev, options };
    });
  }

  function onTypeChange(type: QuestionType) {
    setForm((prev) => ({
      ...prev,
      type,
      checkMode: isTextualType(type) ? prev.checkMode : "simple",
      options:
        type === "single_choice" || type === "multiple_choice" || type === "ordering"
          ? prev.options.length > 0
            ? prev.options
            : [
                { label: "", isCorrect: type === "single_choice" },
                { label: "", isCorrect: false },
              ]
          : [],
    }));
  }

  function normalizeOptions(type: QuestionType) {
    const options = form.options
      .map((option) => ({ label: option.label.trim(), isCorrect: option.isCorrect }))
      .filter((option) => option.label.length > 0);

    if (type === "single_choice") {
      let hasCorrect = false;

      return options.map((option) => {
        if (!hasCorrect && option.isCorrect) {
          hasCorrect = true;
          return option;
        }

        return { ...option, isCorrect: false };
      });
    }

    if (type === "ordering") {
      return options.map((option) => ({ ...option, isCorrect: true }));
    }

    return options;
  }

  function onSubmit() {
    startTransition(async () => {
      try {
        const options = normalizeOptions(form.type);
        const acceptedAnswers = form.acceptedAnswersText
          .split(/[,\n]/)
          .map((item) => item.trim())
          .filter(Boolean);

        const result = await upsertQuestion({
          testId,
          questionId: editingQuestionId ?? undefined,
          type: form.type,
          prompt: form.prompt,
          points: form.points,
          orderIndex:
            editingQuestionId
              ? questions.find((question) => question.id === editingQuestionId)?.orderIndex ?? nextOrder
              : nextOrder,
          checkMode: isTextualType(form.type) ? form.checkMode : "simple",
          options,
          acceptedAnswers,
          caseSensitive: form.caseSensitive,
          aiRubric: form.aiRubric,
          numberTolerance: form.type === "number" ? Number(form.numberTolerance || 0) : undefined,
        });

        if (!result.ok) {
          toast.error(result.message);
          return;
        }

        toast.success(result.message);
        router.refresh();
        setDialogOpen(false);
      } catch {
        toast.error("Не удалось сохранить вопрос");
      }
    });
  }

  function onDelete(questionId: string) {
    startTransition(async () => {
      const result = await deleteQuestion(questionId);

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      setQuestions((prev) => prev.filter((item) => item.id !== questionId));
      toast.success(result.message);
      router.refresh();
    });
  }

  function onReorder(questionId: string, direction: "up" | "down") {
    startTransition(async () => {
      const result = await reorderQuestion({ testId, questionId, direction });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  const showsOptions = form.type === "single_choice" || form.type === "multiple_choice" || form.type === "ordering";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Конструктор вопросов теста</p>
        <Dialog open={isDialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={openCreateDialog}>
              <Plus className="size-4" />
              Добавить вопрос
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{editingQuestionId ? "Редактировать вопрос" : "Новый вопрос"}</DialogTitle>
            </DialogHeader>

            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Тип вопроса</Label>
                  <Select value={form.type} onValueChange={(value) => onTypeChange(value as QuestionType)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="single_choice">Выбор одного</SelectItem>
                      <SelectItem value="multiple_choice">Выбор нескольких</SelectItem>
                      <SelectItem value="ordering">Правильный порядок</SelectItem>
                      <SelectItem value="number">Ответ число</SelectItem>
                      <SelectItem value="one_word">Ответ слово</SelectItem>
                      <SelectItem value="open_text">Открытый ответ</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="points">Максимум баллов</Label>
                  <Input
                    id="points"
                    type="number"
                    min={0}
                    step="0.5"
                    value={form.points}
                    onChange={(event) => setForm((prev) => ({ ...prev, points: Number(event.target.value) }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="prompt">Текст вопроса</Label>
                <textarea
                  id="prompt"
                  rows={3}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={form.prompt}
                  onChange={(event) => setForm((prev) => ({ ...prev, prompt: event.target.value }))}
                />
              </div>

              {isTextualType(form.type) ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Режим проверки</Label>
                    <Select
                      value={form.checkMode}
                      onValueChange={(value) => setForm((prev) => ({ ...prev, checkMode: value as CheckMode }))}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="simple">Simple</SelectItem>
                        <SelectItem value="ai">AI</SelectItem>
                        <SelectItem value="manual">Manual</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {form.type === "number" ? (
                    <div className="space-y-2">
                      <Label htmlFor="numberTolerance">Допуск числа</Label>
                      <Input
                        id="numberTolerance"
                        type="number"
                        step="0.0001"
                        min={0}
                        value={form.numberTolerance}
                        onChange={(event) => setForm((prev) => ({ ...prev, numberTolerance: event.target.value }))}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {(form.type === "one_word" || form.type === "number") && form.checkMode === "simple" ? (
                <div className="space-y-2">
                  <Label htmlFor="acceptedAnswers">Правильные ответы (через запятую)</Label>
                  <Input
                    id="acceptedAnswers"
                    value={form.acceptedAnswersText}
                    onChange={(event) => setForm((prev) => ({ ...prev, acceptedAnswersText: event.target.value }))}
                    placeholder={form.type === "number" ? "1, 1.0, 1,00" : "ответ1, ответ2"}
                  />
                </div>
              ) : null}

              {form.type === "one_word" ? (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.caseSensitive}
                    onChange={(event) => setForm((prev) => ({ ...prev, caseSensitive: event.target.checked }))}
                  />
                  Учитывать регистр
                </label>
              ) : null}

              {isTextualType(form.type) && form.checkMode === "ai" ? (
                <div className="space-y-2">
                  <Label htmlFor="aiRubric">Промпт/рубрика для AI проверки</Label>
                  <textarea
                    id="aiRubric"
                    rows={4}
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                    value={form.aiRubric}
                    onChange={(event) => setForm((prev) => ({ ...prev, aiRubric: event.target.value }))}
                    placeholder="Опишите критерии оценивания"
                  />
                </div>
              ) : null}

              {showsOptions ? (
                <div className="space-y-2 rounded-md border p-3">
                  <div className="flex items-center justify-between">
                    <Label>Варианты ответа</Label>
                    <Button type="button" size="sm" variant="outline" onClick={addOption}>
                      Добавить вариант
                    </Button>
                  </div>

                  <div className="space-y-2">
                    {form.options.map((option, index) => (
                      <div key={`${index}-${option.label}`} className="grid grid-cols-[1fr_auto] gap-2 rounded-md border p-2">
                        <div className="space-y-2">
                          <Input
                            value={option.label}
                            onChange={(event) =>
                              setForm((prev) => ({
                                ...prev,
                                options: prev.options.map((item, idx) =>
                                  idx === index ? { ...item, label: event.target.value } : item
                                ),
                              }))
                            }
                            placeholder={`Вариант ${index + 1}`}
                          />

                          {form.type === "single_choice" ? (
                            <label className="flex items-center gap-2 text-sm">
                              <input
                                type="radio"
                                checked={option.isCorrect}
                                onChange={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    options: prev.options.map((item, idx) => ({
                                      ...item,
                                      isCorrect: idx === index,
                                    })),
                                  }))
                                }
                              />
                              Правильный вариант
                            </label>
                          ) : null}

                          {form.type === "multiple_choice" ? (
                            <label className="flex items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={option.isCorrect}
                                onChange={(event) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    options: prev.options.map((item, idx) =>
                                      idx === index ? { ...item, isCorrect: event.target.checked } : item
                                    ),
                                  }))
                                }
                              />
                              Правильный вариант
                            </label>
                          ) : null}
                        </div>

                        <div className="flex flex-col gap-2">
                          <Button type="button" size="icon" variant="outline" onClick={() => moveOption(index, "up")}>
                            <ArrowUp className="size-4" />
                          </Button>
                          <Button type="button" size="icon" variant="outline" onClick={() => moveOption(index, "down")}>
                            <ArrowDown className="size-4" />
                          </Button>
                          <Button type="button" size="icon" variant="destructive" onClick={() => removeOption(index)}>
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <Button type="button" onClick={onSubmit} disabled={isPending} className="w-full">
                {isPending ? "Сохраняем..." : "Сохранить вопрос"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-2">
        {questions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Вопросов пока нет.</p>
        ) : (
          questions
            .slice()
            .sort((a, b) => a.orderIndex - b.orderIndex)
            .map((question) => (
              <div key={question.id} className="rounded-md border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      #{question.orderIndex} {question.prompt}
                    </p>
                    <div className="flex flex-wrap gap-1 text-xs">
                      <Badge variant="secondary">{question.type}</Badge>
                      <Badge variant="secondary">{question.checkMode}</Badge>
                      <Badge variant="secondary">{question.points} балл.</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="icon-sm" variant="outline" onClick={() => onReorder(question.id, "up")}>
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button size="icon-sm" variant="outline" onClick={() => onReorder(question.id, "down")}>
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button size="icon-sm" variant="outline" onClick={() => openEditDialog(question)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button size="icon-sm" variant="destructive" onClick={() => onDelete(question.id)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
        )}
      </div>
    </div>
  );
}
