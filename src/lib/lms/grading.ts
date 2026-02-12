import type { InferSelectModel } from "drizzle-orm";

import type { questionOptions, questionValidationRules, testQuestions } from "@/db/schema";

type TestQuestion = InferSelectModel<typeof testQuestions>;
type QuestionOption = InferSelectModel<typeof questionOptions>;
type ValidationRule = InferSelectModel<typeof questionValidationRules>;

function normalizeText(input: string, caseSensitive: boolean) {
  const trimmed = input.trim();
  return caseSensitive ? trimmed : trimmed.toLowerCase();
}

export function gradeQuestion(input: {
  question: TestQuestion;
  options: QuestionOption[];
  validationRule?: ValidationRule | null;
  answerText?: string | null;
  selectedOptionIds?: string[] | null;
  orderedOptionIds?: string[] | null;
}): { autoScore: number; gradingStatus: "auto_graded" | "pending" } {
  const maxPoints = Number(input.question.points);

  if (input.question.type === "open_text") {
    return { autoScore: 0, gradingStatus: "pending" };
  }

  if (input.question.type === "single_choice") {
    const correct = input.options.find((option) => option.isCorrect);
    const selected = input.selectedOptionIds?.[0];
    return {
      autoScore: correct && selected === correct.id ? maxPoints : 0,
      gradingStatus: "auto_graded",
    };
  }

  if (input.question.type === "multiple_choice") {
    const correctSet = new Set(input.options.filter((o) => o.isCorrect).map((o) => o.id));
    const selected = new Set(input.selectedOptionIds ?? []);
    const isSameSize = correctSet.size === selected.size;
    const isExact = isSameSize && [...correctSet].every((item) => selected.has(item));

    return {
      autoScore: isExact ? maxPoints : 0,
      gradingStatus: "auto_graded",
    };
  }

  if (input.question.type === "ordering") {
    const expected = input.options
      .slice()
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((option) => option.id);

    const actual = input.orderedOptionIds ?? [];
    const isExact = expected.length === actual.length && expected.every((id, idx) => actual[idx] === id);

    return {
      autoScore: isExact ? maxPoints : 0,
      gradingStatus: "auto_graded",
    };
  }

  const rule = input.validationRule;

  if (!rule) {
    return { autoScore: 0, gradingStatus: "auto_graded" };
  }

  const answer = normalizeText(input.answerText ?? "", rule.caseSensitive);
  const accepted = (rule.acceptedAnswers ?? []).map((item) => normalizeText(item, rule.caseSensitive));

  return {
    autoScore: accepted.includes(answer) ? maxPoints : 0,
    gradingStatus: "auto_graded",
  };
}

export function clampPercent(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}
