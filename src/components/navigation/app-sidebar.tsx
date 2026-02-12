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

import { Badge } from "@/components/ui/badge";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useCurrentUser } from "@/hooks/use-current-user";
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

export function AppSidebar() {
  const { user } = useCurrentUser();

  const learnerNav: NavItem[] = [
    { href: "/learner/courses", label: "Мои курсы", icon: BookOpen },
    { href: "/profile", label: "Профиль", icon: UserCog },
  ];

  const staffNav: NavItem[] = [
    { href: "/staff/dashboard", label: "Дашборд", icon: LayoutDashboard },
    { href: "/staff/courses", label: "Курсы", icon: ClipboardCheck },
    { href: "/staff/monitoring", label: "Мониторинг", icon: ShieldCheck },
    { href: "/profile", label: "Профиль", icon: UserCog },
  ];

  if (user?.roles.includes("admin")) {
    staffNav.push({ href: "/staff/users", label: "Пользователи", icon: Users });
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <div className="space-y-2 rounded-md border border-sidebar-border p-3 group-data-[collapsible=icon]:p-2">
          <div className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary/15 text-xs font-bold text-primary">
              S
            </div>
            <p className="text-sm font-semibold group-data-[collapsible=icon]:hidden">Shturman LMS</p>
          </div>
          <p className="text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
            {user?.fullName ?? "Загрузка..."}
          </p>
          <div className="flex flex-wrap gap-1 group-data-[collapsible=icon]:hidden">
            {(user?.roles ?? []).map((role) => (
              <Badge key={role} variant="secondary" className="text-[10px]">
                {roleLabel(role)}
              </Badge>
            ))}
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {user?.roles.includes("learner") ? <NavSection title="Слушатель" items={learnerNav} /> : null}
        {user?.roles.some((role) => role === "teacher" || role === "admin") ? (
          <NavSection title="Сотрудники" items={staffNav} />
        ) : null}
      </SidebarContent>
    </Sidebar>
  );
}
