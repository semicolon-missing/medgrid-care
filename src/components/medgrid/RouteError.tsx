import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Component, type ReactNode, useEffect } from "react";
import { reportLovableError } from "@/lib/lovable-error-reporting";

/** Per-route error screen: the header and SOS stay usable when one page crashes. */
export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "medgrid_route_error" });
  }, [error]);
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">This section didn't load</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        The rest of MedGrid still works. The SOS button is at the top of the page.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Try again
        </button>
        <Link to="/" className="rounded-md border bg-card px-4 py-2 text-sm font-medium">
          Go home
        </Link>
      </div>
    </div>
  );
}

/** React boundary for plugged-in feature code (e.g. Person 3's SOS flow). */
export class FeatureBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    reportLovableError(error, { boundary: "medgrid_feature_boundary" });
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
