import { successResponse, unauthorizedResponse } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/get-current-user";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return unauthorizedResponse();
  }

  return successResponse(user);
}
