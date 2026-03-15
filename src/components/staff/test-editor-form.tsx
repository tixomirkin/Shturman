"use client";

import { useState } from "react";

import { MarkdownEditor } from "@/components/forms/markdown-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type TestDefaults = {
  title: string;
  description: string;
  instructionsMarkdown: string;
  maxAttempts: number;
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
        <div className="md:col-span-2 flex items-center gap-2">
          <input id="isPublished" name="isPublished" type="checkbox" defaultChecked={defaults.isPublished} />
          <Label htmlFor="isPublished">Опубликован</Label>
        </div>
      </div>
      <Button type="submit">Сохранить тест</Button>
    </form>
  );
}
