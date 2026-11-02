import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Small shared layout pieces for MedGrid pages. */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn("mx-auto max-w-6xl px-4 py-8 md:py-12", className)}>{children}</main>;
}

export function PageTitle({ eyebrow, title, intro }: { eyebrow?: string; title: string; intro?: ReactNode }) {
  return (
    <header className="mb-8 max-w-3xl">
      {eyebrow && (
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      )}
      <h1 className="font-display text-4xl font-semibold leading-tight text-foreground md:text-5xl">{title}</h1>
      {intro && <div className="mt-3 text-base text-muted-foreground md:text-lg">{intro}</div>}
    </header>
  );
}

export function Card({ children, className, ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-xl border bg-card p-5 text-card-foreground shadow-card", className)} {...rest}>
      {children}
    </div>
  );
}

export function Chips({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {items.map((i) => (
        <li key={i} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
          {i}
        </li>
      ))}
    </ul>
  );
}

export const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";
