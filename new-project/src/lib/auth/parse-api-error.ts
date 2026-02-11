type ApiErrorPayload = {
  ok?: boolean;
  message?: string;
  code?: string;
};

export async function parseApiError(
  response: Response,
  fallbackMessage: string
): Promise<{ message: string; code?: string }> {
  try {
    const payload = (await response.json()) as ApiErrorPayload;

    return {
      message: payload.message ?? fallbackMessage,
      code: payload.code,
    };
  } catch {
    return { message: fallbackMessage };
  }
}
