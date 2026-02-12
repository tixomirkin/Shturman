"use client";

import { PlusCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { createCourse } from "@/app/(protected)/staff/actions";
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

export function CreateCourseDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="size-4" />
          Создать курс
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новый курс</DialogTitle>
          <DialogDescription>Создайте курс и задайте его статус.</DialogDescription>
        </DialogHeader>
        <form
          action={(formData) => {
            startTransition(async () => {
              const result = await createCourse({
                title: String(formData.get("title") ?? ""),
                description: String(formData.get("description") ?? ""),
                status: String(formData.get("status") ?? "draft") as "draft" | "published" | "archived",
              });

              if (result.ok) {
                toast.success(result.message);
                setOpen(false);
                router.refresh();
              } else {
                toast.error(result.message);
              }
            });
          }}
          className="space-y-3"
        >
          <div className="space-y-2">
            <Label htmlFor="title">Название</Label>
            <Input id="title" name="title" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Описание</Label>
            <Input id="description" name="description" />
          </div>
          <div className="space-y-2">
            <Label>Статус</Label>
            <Select defaultValue="draft" name="status">
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Выберите статус" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Черновик</SelectItem>
                <SelectItem value="published">Опубликован</SelectItem>
                <SelectItem value="archived">Архив</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            Создать
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
