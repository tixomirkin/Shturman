import { errorResponse, successResponse } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/get-current-user";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return errorResponse("UNAUTHORIZED", "Требуется авторизация", 401);
  }

  return successResponse(user);
}
