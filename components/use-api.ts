"use client";

import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/types";

export interface LoadError {
  message: string;
  details: string[];
}

interface Body<T, M> {
  data: T;
  meta: M;
}

type Outcome<T, M> = { body: Body<T, M> } | { error: LoadError };

const GENERIC_ERROR: LoadError = {
  message: "The usage service did not respond as expected. Check your connection and try again.",
  details: [],
};

/** Turns a failed response into something worth showing. Never throws. */
export async function readApiError(response: Response): Promise<LoadError> {
  // The session ran out while the page was open. Reloading goes to sign in, then back here.
  if (response.status === 401) window.location.reload();
  try {
    const { error } = (await response.json()) as ApiError;
    return { message: error.message, details: error.details ?? [] };
  } catch {
    return GENERIC_ERROR;
  }
}

async function load<T, M>(url: string, signal: AbortSignal): Promise<Outcome<T, M>> {
  const response = await fetch(url, { signal });
  if (!response.ok) return { error: await readApiError(response) };
  const body = (await response.json()) as Partial<Body<T, M>>;
  return body.data && body.meta
    ? { body: { data: body.data, meta: body.meta } }
    : { error: GENERIC_ERROR };
}

/** Loads a { data, meta } endpoint. Keeps the last result visible while refreshing. */
export function useApi<T, M>(url: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; outcome: Outcome<T, M> } | null>(null);
  const key = `${attempt}|${url}`;

  useEffect(() => {
    const controller = new AbortController();
    load<T, M>(url, controller.signal)
      .catch((): Outcome<T, M> => ({ error: GENERIC_ERROR }))
      .then((outcome) => {
        if (!controller.signal.aborted) setResult({ key, outcome });
      });
    return () => controller.abort();
  }, [key, url]);

  const isLoading = result?.key !== key;
  const outcome = result?.outcome;
  return {
    isLoading,
    data: outcome && "body" in outcome ? outcome.body.data : null,
    meta: outcome && "body" in outcome ? outcome.body.meta : null,
    error: !isLoading && outcome && "error" in outcome ? outcome.error : null,
    retry: () => setAttempt((n) => n + 1),
  };
}
