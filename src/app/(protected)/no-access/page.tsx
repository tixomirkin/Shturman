import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NoAccessPage() {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Доступ ограничен</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <p>Вы авторизованы, но для вашего аккаунта не назначена учебная или staff-роль.</p>
        <p>Обратитесь к администратору, чтобы получить доступ к разделам LMS.</p>
      </CardContent>
    </Card>
  );
}
