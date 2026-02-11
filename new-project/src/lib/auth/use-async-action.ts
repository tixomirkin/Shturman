"use client";

import { useCallback, useState } from "react";

export function useAsyncAction<TArgs extends unknown[]>(
  action: (...args: TArgs) => Promise<void>
) {
  const [isLoading, setIsLoading] = useState(false);

  const run = useCallback(
    async (...args: TArgs) => {
      if (isLoading) {
        return;
      }

      setIsLoading(true);

      try {
        await action(...args);
      } finally {
        setIsLoading(false);
      }
    },
    [action, isLoading]
  );

  return { run, isLoading };
}
