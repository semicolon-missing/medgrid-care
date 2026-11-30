import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

/** Per-route error screen: the header stays usable when one page fails. */
export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">This section didn't load</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Something went wrong."}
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
