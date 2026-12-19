"use client";

/** View state lives in the URL, so any view can be shared or bookmarked. */
export function updateUrl(patch: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(patch)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

export const clearFilters = () =>
  updateUrl({ service: null, search: null, from: null, to: null });
