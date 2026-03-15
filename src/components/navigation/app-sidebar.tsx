"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import {
  BookOpen,
  ClipboardCheck,
  LayoutDashboard,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { useCurrentUser } from "@/hooks/use-current-user";
import type { AuthUser } from "@/lib/auth/types";
import { roleLabel } from "@/lib/lms/labels";

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

function NavSection({ title, items }: { title: string; items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{title}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton asChild isActive={isActive}>
                  <Link href={item.href}>
                    <item.icon className="size-4" />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar({ initialUser }: { initialUser: AuthUser }) {
  const { user } = useCurrentUser();
  const resolvedUser = user ?? initialUser;

  const learnerNav: NavItem[] = [
    { href: "/learner/courses", label: "Мои курсы", icon: BookOpen },
    { href: "/profile", label: "Профиль", icon: UserCog },
  ];

  const staffNav: NavItem[] = [
    { href: "/staff/dashboard", label: "Дашборд", icon: LayoutDashboard },
    { href: "/staff/courses", label: "Курсы", icon: ClipboardCheck },
    { href: "/staff/monitoring", label: "Успеваемость", icon: ShieldCheck },
    { href: "/staff/review", label: "Проверка", icon: ShieldCheck },
    { href: "/profile", label: "Профиль", icon: UserCog },
  ];

  if (resolvedUser.roles.includes("admin")) {
    staffNav.push({ href: "/staff/users", label: "Пользователи", icon: Users });
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <div className="rounded-2xl border border-sidebar-border/70 bg-sidebar-accent/50 p-3 shadow-sm group-data-[collapsible=icon]:p-2">
          <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
            <div className="flex size-9 items-center justify-center rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-sm">
              S
            </div>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="text-sm font-semibold">Shturman LMS</p>
              <p className="text-xs text-muted-foreground">Система обучения</p>
            </div>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {resolvedUser.roles.includes("learner") ? <NavSection title="Слушатель" items={learnerNav} /> : null}
        {resolvedUser.roles.some((role) => role === "teacher" || role === "admin") ? (
          <NavSection title="Сотрудники" items={staffNav} />
        ) : null}
      </SidebarContent>

      <SidebarSeparator />
      <SidebarFooter>
        <Link
          href="/profile"
          className="flex items-center gap-3 rounded-2xl border border-sidebar-border/70 bg-sidebar-accent/40 p-3 transition-colors hover:bg-sidebar-accent"
        >
          <UserAvatar
            fullName={resolvedUser.fullName}
            avatarUrl={resolvedUser.avatarUrl}
            className="size-10 rounded-xl border-sidebar-border/70 group-data-[collapsible=icon]:size-9"
          />
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-medium">{resolvedUser.fullName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {resolvedUser.roles.map((role) => roleLabel(role)).join(", ")}
            </p>
          </div>
        </Link>

        <div className="group-data-[collapsible=icon]:hidden">
          <SignOutButton className="w-full justify-start rounded-xl" />
        </div>
        <div className="hidden group-data-[collapsible=icon]:block">
          <SignOutButton size="icon-sm" hideLabel className="w-full rounded-xl px-0" />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
