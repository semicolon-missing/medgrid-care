import { CheckCircle2, XCircle } from "lucide-react";
import type { RuleStep } from "@shared/types";

/** Shows exactly which plain-code rules ran and what each decided. */
export function RulesTrace({ steps }: { steps: RuleStep[] }) {
  return (
    <ol className="space-y-1.5" data-testid="rules-trace">
      {steps.map((s) => (
        <li key={s.rule} className="flex gap-2 text-sm">
          {s.passed ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-label="passed" />
          ) : (
            <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="stopped" />
          )}
          <span>
            <strong>{s.rule}.</strong> <span className="text-muted-foreground">{s.detail}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
