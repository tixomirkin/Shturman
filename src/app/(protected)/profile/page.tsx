import { changeMyPassword, updateMyProfile } from "@/app/(protected)/learner/actions";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/lms/guards";

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Профиль</CardTitle>
          <SignOutButton />
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            action={async (formData) => {
              "use server";

              await updateMyProfile({
                fullName: String(formData.get("fullName") ?? ""),
                email: String(formData.get("email") ?? ""),
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="fullName">ФИО</Label>
              <Input id="fullName" name="fullName" defaultValue={user.fullName} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" defaultValue={user.email} required />
            </div>
            <Button type="submit">Сохранить профиль</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Смена пароля</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            action={async (formData) => {
              "use server";

              await changeMyPassword({
                currentPassword: String(formData.get("currentPassword") ?? ""),
                newPassword: String(formData.get("newPassword") ?? ""),
                confirmPassword: String(formData.get("confirmPassword") ?? ""),
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Текущий пароль</Label>
              <Input id="currentPassword" name="currentPassword" type="password" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">Новый пароль</Label>
              <Input id="newPassword" name="newPassword" type="password" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Подтверждение</Label>
              <Input id="confirmPassword" name="confirmPassword" type="password" required />
            </div>
            <Button type="submit" variant="outline">
              Обновить пароль
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
