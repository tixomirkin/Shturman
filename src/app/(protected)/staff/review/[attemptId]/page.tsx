import Link from "next/link";
import { notFound } from "next/navigation";

import { finalizeAttemptReview, getAttemptForReview, gradeAnswerManually } from "@/app/(protected)/staff/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default async function StaffAttemptReviewPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const attempt = await getAttemptForReview(attemptId);

  if (!attempt) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Проверка попытки</h1>
          <p className="text-sm text-muted-foreground">
            {attempt.learnerName} — {attempt.testTitle} (#{attempt.attemptNumber})
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/staff/review">К списку проверок</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ответы</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {attempt.answers.map((answer, index) => (
            <div key={answer.answerId} className="space-y-3 rounded-md border p-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">
                  {index + 1}. {answer.prompt}
                </p>
                <p className="text-xs text-muted-foreground">
                  Тип: {answer.questionType} | Режим: {answer.checkMode} | Макс. балл: {answer.maxPoints}
                </p>
              </div>

              <div className="text-sm">
                {answer.answerText ? <p>Ответ: {answer.answerText}</p> : null}
                {answer.selectedOptionIds && answer.selectedOptionIds.length > 0 ? (
                  <p>Выбрано вариантов: {answer.selectedOptionIds.length}</p>
                ) : null}
                {answer.orderedOptionIds && answer.orderedOptionIds.length > 0 ? (
                  <p>Порядок передан: {answer.orderedOptionIds.join(", ")}</p>
                ) : null}
                <p className="text-muted-foreground">
                  Авто: {answer.autoScore.toFixed(2)} | Ручной: {answer.manualScore.toFixed(2)} | Итог: {answer.finalScore.toFixed(2)}
                </p>
              </div>

              <form
                className="grid gap-2 md:grid-cols-3"
                action={async (formData) => {
                  "use server";

                  await gradeAnswerManually({
                    answerId: String(formData.get("answerId") ?? ""),
                    score: Number(formData.get("score") ?? 0),
                    feedback: String(formData.get("feedback") ?? ""),
                  });
                }}
              >
                <input type="hidden" name="answerId" value={answer.answerId} />
                <div className="space-y-2">
                  <Label htmlFor={`score-${answer.answerId}`}>Балл</Label>
                  <Input
                    id={`score-${answer.answerId}`}
                    name="score"
                    type="number"
                    min={0}
                    max={answer.maxPoints}
                    step="0.01"
                    defaultValue={answer.finalScore.toFixed(2)}
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor={`feedback-${answer.answerId}`}>Комментарий преподавателя</Label>
                  <Input
                    id={`feedback-${answer.answerId}`}
                    name="feedback"
                    defaultValue={answer.teacherFeedback ?? ""}
                  />
                </div>
                <div>
                  <Button type="submit" size="sm" variant="outline">
                    Сохранить оценку
                  </Button>
                </div>
              </form>
            </div>
          ))}
        </CardContent>
      </Card>

      <form
        action={async () => {
          "use server";
          await finalizeAttemptReview(attempt.attemptId);
        }}
      >
        <Button type="submit">Завершить проверку попытки</Button>
      </form>
    </div>
  );
}
