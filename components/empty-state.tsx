import { Icon } from "./icons";

interface EmptyStateProps {
  kind?: "empty" | "error";
  title: string;
  children: React.ReactNode;
  action: { label: string; onClick: () => void };
}

/** Empty and error states: say what happened and offer the way out. */
export function EmptyState({ kind = "empty", title, children, action }: EmptyStateProps) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className="panel flex flex-col items-center px-6 py-14 text-center"
    >
      <span className="grid size-10 place-items-center rounded-lg border border-line bg-raised text-muted">
        <Icon name={kind === "error" ? "alert" : "search"} className="size-5" />
      </span>
      <h2 className="mt-4 font-semibold">{title}</h2>
      <div className="mt-1 max-w-prose text-sm text-muted">{children}</div>
      <button type="button" onClick={action.onClick} className="btn-secondary mt-5">
        {action.label}
      </button>
    </div>
  );
}
