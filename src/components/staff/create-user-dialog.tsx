"use client";

import { UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { createUserByAdmin } from "@/app/(protected)/staff/actions";
import { MultiSelect } from "@/components/forms/multi-select";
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

export function CreateUserDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="size-4" />
          Создать пользователя
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новый пользователь</DialogTitle>
          <DialogDescription>Создание аккаунта с ролями доступа.</DialogDescription>
        </DialogHeader>
        <form
          action={(formData) => {
            startTransition(async () => {
              const roles = String(formData.get("roles") ?? "")
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean) as ("learner" | "teacher" | "admin")[];

              const result = await createUserByAdmin({
                fullName: String(formData.get("fullName") ?? ""),
                email: String(formData.get("email") ?? ""),
                password: String(formData.get("password") ?? ""),
                roles,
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
            <Label htmlFor="fullName">ФИО</Label>
            <Input id="fullName" name="fullName" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Временный пароль</Label>
            <Input id="password" name="password" type="password" required />
          </div>
          <div className="space-y-2">
            <Label>Роли</Label>
            <MultiSelect
              name="roles"
              placeholder="Выберите роли"
              defaultValue={["learner"]}
              options={[
                { value: "learner", label: "Слушатель" },
                { value: "teacher", label: "Преподаватель" },
                { value: "admin", label: "Администратор" },
              ]}
            />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            Создать
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
