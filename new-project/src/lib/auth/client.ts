type AuthFetchInit = RequestInit & {
  retryOn401?: boolean;
};

let inFlightRefresh: Promise<boolean> | null = null;

function isRefreshRequest(input: RequestInfo | URL): boolean {
  if (typeof input === "string") {
    return input.includes("/api/auth/refresh");
  }

  if (input instanceof URL) {
    return input.pathname === "/api/auth/refresh";
  }

  return input.url.includes("/api/auth/refresh");
}

function buildRequest(input: RequestInfo | URL, init: AuthFetchInit): Request {
  const fetchInit: RequestInit = { ...init };
  delete (fetchInit as AuthFetchInit).retryOn401;

  return new Request(input, {
    credentials: "include",
    cache: "no-store",
    ...fetchInit,
  });
}

async function refreshSession(): Promise<boolean> {
  if (!inFlightRefresh) {
    inFlightRefresh = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        inFlightRefresh = null;
      });
  }

  return inFlightRefresh;
}

export async function authFetch(
  input: RequestInfo | URL,
  init: AuthFetchInit = {}
): Promise<Response> {
  const retryOn401 = init.retryOn401 ?? true;
  const request = buildRequest(input, init);
  const retryRequest = retryOn401 ? request.clone() : null;
  let response = await fetch(request);

  if (!retryOn401 || response.status !== 401 || isRefreshRequest(input)) {
    return response;
  }

  const refreshed = await refreshSession();

  if (!refreshed || !retryRequest) {
    return response;
  }

  response = await fetch(retryRequest);

  return response;
}
