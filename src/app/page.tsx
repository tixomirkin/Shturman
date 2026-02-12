import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/get-current-user";

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/auth/sign-in");
  }

  if (user.roles.includes("learner")) {
    redirect("/learner/courses");
  }

  if (user.roles.includes("teacher") || user.roles.includes("admin")) {
    redirect("/staff/dashboard");
  }

  redirect("/no-access");
}
