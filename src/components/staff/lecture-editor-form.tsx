"use client";

import { useState } from "react";

import { MarkdownEditor } from "@/components/forms/markdown-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type LectureDefaults = {
  title: string;
  summary: string;
  markdownContent: string;
  orderIndex: number;
  estimatedMinutes: number;
  isPublished: boolean;
  attachmentName: string;
  attachmentUrl: string;
};

export function LectureEditorForm({
  action,
  defaults,
}: {
  action: (formData: FormData) => Promise<void>;
  defaults: LectureDefaults;
}) {
  const [markdown, setMarkdown] = useState(defaults.markdownContent);

  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">Заголовок</Label>
          <Input id="title" name="title" defaultValue={defaults.title} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="orderIndex">Порядок</Label>
          <Input id="orderIndex" name="orderIndex" type="number" defaultValue={defaults.orderIndex} min={1} required />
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
        <div className="flex items-center gap-2 pt-8">
          <input id="isPublished" name="isPublished" type="checkbox" defaultChecked={defaults.isPublished} />
          <Label htmlFor="isPublished">Опубликовано</Label>
        </div>
        <div className="space-y-2">
          <Label htmlFor="attachmentName">Имя файла</Label>
          <Input id="attachmentName" name="attachmentName" defaultValue={defaults.attachmentName} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="attachmentUrl">URL файла</Label>
          <Input id="attachmentUrl" name="attachmentUrl" defaultValue={defaults.attachmentUrl} />
        </div>
      </div>
      <Button type="submit">Сохранить лекцию</Button>
    </form>
  );
}
