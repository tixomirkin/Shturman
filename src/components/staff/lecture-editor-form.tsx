"use client";

import { FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { MarkdownEditor } from "@/components/forms/markdown-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type LectureDefaults = {
  title: string;
  summary: string;
  markdownContent: string;
  estimatedMinutes: number;
  publicationStatus: "draft" | "published" | "archived";
};

export function LectureEditorForm({
  action,
  defaults,
}: {
  action: (formData: FormData) => Promise<void>;
  defaults: LectureDefaults;
}) {
  const [markdown, setMarkdown] = useState(defaults.markdownContent);
  const [isPending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      try {
        await action(formData);
        toast.success("Лекция сохранена");
      } catch (error) {
        if (error instanceof Error && error.message) {
          toast.error(error.message);
          return;
        }

        toast.error("Не удалось сохранить лекцию");
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">Заголовок</Label>
          <Input id="title" name="title" defaultValue={defaults.title} required />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="summary">Краткое описание</Label>
          <Input id="summary" name="summary" defaultValue={defaults.summary} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Markdown-контент</Label>
          <input type="hidden" name="markdownContent" value={markdown} />
          <MarkdownEditor value={markdown} onChange={setMarkdown} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="estimatedMinutes">Длительность, мин</Label>
          <Input id="estimatedMinutes" name="estimatedMinutes" type="number" min={1} defaultValue={defaults.estimatedMinutes} />
        </div>
        <div className="space-y-2">
          <Label>Статус публикации</Label>
          <Select name="publicationStatus" defaultValue={defaults.publicationStatus}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="archived">Архив</SelectItem>
              <SelectItem value="published">Опубликован</SelectItem>
              <SelectItem value="draft">Черновик</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Сохраняем..." : "Сохранить лекцию"}
      </Button>
    </form>
  );
}
