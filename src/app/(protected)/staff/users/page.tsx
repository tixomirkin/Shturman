import { getUsersForAdmin } from "@/app/(protected)/staff/actions";
import { CreateUserDialog } from "@/components/staff/create-user-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdminUser } from "@/lib/lms/guards";
import { roleLabel } from "@/lib/lms/labels";

export default async function StaffUsersPage() {
  await requireAdminUser();
  const users = await getUsersForAdmin();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Пользователи</h1>
          <p className="text-sm text-muted-foreground">Создание пользователей и управление ролями.</p>
        </div>

        <CreateUserDialog />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Список пользователей</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {users.map((user) => (
            <div key={`${user.id}-${user.role ?? "none"}`} className="rounded-md border p-3 text-sm">
              <p className="font-medium">
                {user.fullName} ({user.email})
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
                <Badge variant="secondary">{user.role ? roleLabel(user.role) : "Без роли"}</Badge>
                <span>{user.isActive ? "Активен" : "Неактивен"}</span>
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
