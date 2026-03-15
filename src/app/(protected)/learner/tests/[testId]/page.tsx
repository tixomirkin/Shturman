import { and, desc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";

import { saveTestAnswer, startTestAttempt, submitTestAttempt } from "@/app/(protected)/learner/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/db";
import { questionOptions, testAttempts, testQuestions, tests } from "@/db/schema";
import { requireLearnerUser } from "@/lib/lms/guards";

function fieldName(prefix: string, questionId: string) {
  return `${prefix}-${questionId}`;
}

export default async function LearnerTestPage({
  params,
  searchParams,
}: {
  params: Promise<{ testId: string }>;
  searchParams: Promise<{ attemptId?: string }>;
}) {
  const { testId } = await params;
  const { attemptId } = await searchParams;
  const user = await requireLearnerUser();

  const test = await db.query.tests.findFirst({
    where: and(eq(tests.id, testId), eq(tests.isPublished, true)),
  });

  if (!test) {
    notFound();
  }

  const existingAttempts = await db
    .select({
      id: testAttempts.id,
      status: testAttempts.status,
      attemptNumber: testAttempts.attemptNumber,
      finalScore: testAttempts.finalScore,
      updatedAt: testAttempts.updatedAt,
    })
    .from(testAttempts)
    .where(and(eq(testAttempts.testId, test.id), eq(testAttempts.learnerId, user.id)))
    .orderBy(desc(testAttempts.attemptNumber));

  const selectedAttempt = attemptId
    ? existingAttempts.find((attempt) => attempt.id === attemptId)
    : existingAttempts.find((attempt) => attempt.status === "in_progress");

  const questions = await db
    .select({
      id: testQuestions.id,
      type: testQuestions.type,
      prompt: testQuestions.prompt,
      orderIndex: testQuestions.orderIndex,
      points: testQuestions.points,
    })
    .from(testQuestions)
    .where(eq(testQuestions.testId, test.id))
    .orderBy(testQuestions.orderIndex);

  const optionsByQuestion = new Map<string, { id: string; label: string; orderIndex: number }[]>();

  for (const question of questions) {
    const options = await db
      .select({ id: questionOptions.id, label: questionOptions.label, orderIndex: questionOptions.orderIndex })
      .from(questionOptions)
      .where(eq(questionOptions.questionId, question.id))
      .orderBy(questionOptions.orderIndex);

    optionsByQuestion.set(question.id, options);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{test.title}</h1>
          <p className="text-sm text-muted-foreground">{test.description ?? "Тест без описания"}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          Попытки: {existingAttempts.length}/{test.maxAttempts}
        </p>
      </div>

      {!selectedAttempt ? (
        <Card>
          <CardHeader>
            <CardTitle>Начало теста</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Для прохождения теста создайте новую попытку.</p>
            <form
              action={async () => {
                "use server";

                const createdAttempt = await startTestAttempt(test.id);

                if (createdAttempt.attemptId) {
                  redirect(`/learner/tests/${test.id}?attemptId=${createdAttempt.attemptId}`);
                }
              }}
            >
              <Button type="submit" disabled={existingAttempts.length >= test.maxAttempts}>
                Начать попытку
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              Попытка #{selectedAttempt.attemptNumber} ({selectedAttempt.status})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedAttempt.status !== "in_progress" ? (
              <p className="text-sm text-muted-foreground">
                Попытка уже завершена. Итоговый балл: {selectedAttempt.finalScore ?? "0.00"}
              </p>
            ) : (
              <form
                className="space-y-6"
                action={async (formData) => {
                  "use server";

                  for (const question of questions) {
                    if (question.type === "single_choice") {
                      const selected = formData.get(fieldName("single", question.id));

                      await saveTestAnswer({
                        attemptId: selectedAttempt.id,
                        questionId: question.id,
                        selectedOptionIds: selected ? [String(selected)] : [],
                      });
                    }

                    if (question.type === "multiple_choice") {
                      const options = optionsByQuestion.get(question.id) ?? [];
                      const selectedOptionIds = options
                        .filter((option) => formData.get(fieldName("multi", option.id)) === "on")
                        .map((option) => option.id);

                      await saveTestAnswer({
                        attemptId: selectedAttempt.id,
                        questionId: question.id,
                        selectedOptionIds,
                      });
                    }

                    if (question.type === "ordering") {
                      const rawOrder = String(formData.get(fieldName("ordering", question.id)) ?? "");
                      const orderedOptionIds = rawOrder
                        .split(",")
                        .map((item) => item.trim())
                        .filter(Boolean);

                      await saveTestAnswer({
                        attemptId: selectedAttempt.id,
                        questionId: question.id,
                        orderedOptionIds,
                      });
                    }

                    if (question.type === "open_text" || question.type === "one_word") {
                      await saveTestAnswer({
                        attemptId: selectedAttempt.id,
                        questionId: question.id,
                        answerText: String(formData.get(fieldName("text", question.id)) ?? ""),
                      });
                    }

                    if (question.type === "number") {
                      await saveTestAnswer({
                        attemptId: selectedAttempt.id,
                        questionId: question.id,
                        answerText: String(formData.get(fieldName("number", question.id)) ?? ""),
                      });
                    }
                  }

                  await submitTestAttempt(selectedAttempt.id);
                  redirect(`/learner/tests/${test.id}?attemptId=${selectedAttempt.id}`);
                }}
              >
                {questions.map((question, index) => {
                  const options = optionsByQuestion.get(question.id) ?? [];

                  return (
                    <div key={question.id} className="space-y-2 rounded-md border p-4">
                      <p className="text-sm font-medium">
                        {index + 1}. {question.prompt}
                      </p>
                      <p className="text-xs text-muted-foreground">Тип: {question.type}</p>

                      {question.type === "single_choice" ? (
                        <div className="space-y-2">
                          {options.map((option) => (
                            <label key={option.id} className="flex items-center gap-2 text-sm">
                              <input type="radio" name={fieldName("single", question.id)} value={option.id} />
                              {option.label}
                            </label>
                          ))}
                        </div>
                      ) : null}

                      {question.type === "multiple_choice" ? (
                        <div className="space-y-2">
                          {options.map((option) => (
                            <label key={option.id} className="flex items-center gap-2 text-sm">
                              <input type="checkbox" name={fieldName("multi", option.id)} />
                              {option.label}
                            </label>
                          ))}
                        </div>
                      ) : null}

                      {question.type === "ordering" ? (
                        <div className="space-y-2">
                          <p className="text-xs text-muted-foreground">
                            Введите ID опций через запятую в нужном порядке.
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {options.map((option) => `${option.label}: ${option.id}`).join(" | ")}
                          </p>
                          <input
                            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                            name={fieldName("ordering", question.id)}
                            placeholder="id1,id2,id3"
                          />
                        </div>
                      ) : null}

                      {question.type === "open_text" || question.type === "one_word" ? (
                        <textarea
                          name={fieldName("text", question.id)}
                          rows={question.type === "open_text" ? 4 : 2}
                          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                          placeholder="Введите ответ"
                        />
                      ) : null}

                      {question.type === "number" ? (
                        <input
                          type="number"
                          step="any"
                          name={fieldName("number", question.id)}
                          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                          placeholder="Введите число"
                        />
                      ) : null}
                    </div>
                  );
                })}

                <Button type="submit">Отправить попытку</Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
