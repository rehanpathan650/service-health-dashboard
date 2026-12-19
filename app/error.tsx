"use client";

import { EmptyState } from "@/components/empty-state";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState
      kind="error"
      title="This page could not be shown"
      action={{ label: "Try again", onClick: reset }}
    >
      Something went wrong while building the page. The data itself is unchanged.
    </EmptyState>
  );
}
