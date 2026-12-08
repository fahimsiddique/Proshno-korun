import { cn } from "@/lib/utils";

/** Proshno Korun mark: a speech bubble with a question mark whose dot is a spark of thought. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden="true">
      <path
        d="M14 6h36a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H27l-11 9v-9h-2a8 8 0 0 1-8-8V14a8 8 0 0 1 8-8z"
        fill="#18181B"
      />
      <path
        d="M24 21a8 8 0 1 1 11.5 7.2c-2.2 1-3.5 2.7-3.5 5v1.3"
        fill="none"
        stroke="#FAFAFA"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="42" r="3.6" fill="#FBBF24" />
    </svg>
  );
}

export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-lg font-bold tracking-tight">{name}</span>
    </span>
  );
}
