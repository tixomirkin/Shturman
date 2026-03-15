"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const LABELS: Record<string, string> = {
  staff: "Сотрудники",
  learner: "Слушатель",
  dashboard: "Дашборд",
  courses: "Курсы",
  lectures: "Лекции",
  tests: "Тесты",
  monitoring: "Успеваемость",
  review: "Проверка",
  users: "Пользователи",
  profile: "Профиль",
  "no-access": "Нет доступа",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function segmentLabel(segment: string, previous: string | null) {
  if (LABELS[segment]) {
    return LABELS[segment];
  }

  if (UUID_RE.test(segment)) {
    if (previous === "courses") {
      return "Курс";
    }

    if (previous === "lectures") {
      return "Лекция";
    }

    if (previous === "tests") {
      return "Тест";
    }

    return "Детали";
  }

  return segment;
}

export function AppBreadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  if (segments.length === 0) {
    return null;
  }

  const crumbs = segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join("/")}`;
    const previous = index > 0 ? segments[index - 1] : null;

    return {
      href,
      label: segmentLabel(segment, previous),
      current: index === segments.length - 1,
    };
  });

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb) => (
          <BreadcrumbItem key={crumb.href}>
            {crumb.current ? (
              <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
            ) : (
              <>
                <BreadcrumbLink asChild>
                  <Link href={crumb.href}>{crumb.label}</Link>
                </BreadcrumbLink>
                <BreadcrumbSeparator />
              </>
            )}
          </BreadcrumbItem>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
