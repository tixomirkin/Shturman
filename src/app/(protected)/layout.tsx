import { redirect } from "next/navigation";

import { AppBreadcrumbs } from "@/components/navigation/app-breadcrumbs";
import { AppSidebar } from "@/components/navigation/app-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { getCurrentUser } from "@/lib/auth/get-current-user";

export default async function ProtectedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/auth/sign-in");
  }

  return (
    <SidebarProvider>
      <AppSidebar initialUser={user} />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/60 bg-background/85 px-4 backdrop-blur-xl md:px-6">
          <SidebarTrigger className="-ml-1 rounded-xl border border-border/60 bg-background shadow-xs" />
          <div className="min-w-0">
            <AppBreadcrumbs />
          </div>
        </header>
        <div className="flex-1 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--background)_92%,white),var(--background))] p-4 md:p-6">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
