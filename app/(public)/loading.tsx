import { BookOpen } from "lucide-react";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] flex-col items-center justify-center gap-5 bg-surface px-6 py-16 text-center"
    >
      <div className="rounded-full bg-primary/5 p-6">
        <BookOpen aria-hidden="true" className="h-10 w-10 text-secondary" />
      </div>
      <p className="font-serif text-xl font-semibold text-primary">
        Loading the journal…
      </p>
      <div
        aria-hidden="true"
        className="h-1 w-24 overflow-hidden rounded bg-surface-dim"
      >
        <div className="h-full w-12 animate-pulse rounded bg-secondary" />
      </div>
    </div>
  );
}
