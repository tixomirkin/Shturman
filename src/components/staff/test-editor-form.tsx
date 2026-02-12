"use client";

import { useState } from "react";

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

type TestDefaults = {
  title: string;
  description: string;
  instructionsMarkdown: string;
  orderIndex: number;
  maxAttempts: number;
  gradingMode: "automatic" | "semi_automatic" | "manual";
  openQuestionCheckMode: "ai" | "teacher";
  isPublished: boolean;
};

export function TestEditorForm({
  action,
  defaults,
}: {
  action: (formData: FormData) => Promise<void>;
  defaults: TestDefaults;
}) {
  const [instructions, setInstructions] = useState(defaults.instructionsMarkdown);

  return (
    <form className="space-y-3" action={action}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="title">Название</Label>
          <Input id="title" name="title" defaultValue={defaults.title} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="orderIndex">Порядок</Label>
          <Input id="orderIndex" name="orderIndex" type="number" min={1} defaultValue={defaults.orderIndex} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="maxAttempts">Макс. попыток</Label>
          <Input id="maxAttempts" name="maxAttempts" type="number" min={1} defaultValue={defaults.maxAttempts} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="description">Описание</Label>
          <Input id="description" name="description" defaultValue={defaults.description} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Инструкции (Markdown)</Label>
          <input type="hidden" name="instructionsMarkdown" value={instructions} />
          <MarkdownEditor value={instructions} onChange={setInstructions} height={260} />
        </div>
        <div className="space-y-2">
          <Label>Режим оценки</Label>
          <Select name="gradingMode" defaultValue={defaults.gradingMode}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="automatic">Автоматический</SelectItem>
              <SelectItem value="semi_automatic">Полуавтоматический</SelectItem>
              <SelectItem value="manual">Ручной</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Проверка open_text</Label>
          <Select name="openQuestionCheckMode" defaultValue={defaults.openQuestionCheckMode}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="teacher">Преподаватель</SelectItem>
              <SelectItem value="ai">ИИ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="md:col-span-2 flex items-center gap-2">
          <input id="isPublished" name="isPublished" type="checkbox" defaultChecked={defaults.isPublished} />
          <Label htmlFor="isPublished">Опубликован</Label>
        </div>
      </div>
      <Button type="submit">Сохранить тест</Button>
    </form>
  );
}
