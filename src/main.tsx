import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import "./styles.css";
import { routeTree } from "./routeTree.gen";
import { loadCatalog } from "./data";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const router = createRouter({
  routeTree,
  context: { queryClient },
  scrollRestoration: true,
  defaultPreload: "intent",
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const rootEl = document.getElementById("root")!;
const root = createRoot(rootEl);

function Boot({ error }: { error?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-6 text-center">
      <div className="max-w-md">
        <p className="font-display text-3xl font-semibold text-primary">MedGrid</p>
        {error ? (
          <>
            <p className="mt-4 font-semibold">The MedGrid API is not reachable.</p>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Start it with <code className="rounded bg-muted px-1">npm run dev</code> (development)
              or <code className="rounded bg-muted px-1">npm start</code> (production), then reload.
            </p>
            <button
              className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              onClick={() => location.reload()}
            >
              Try again
            </button>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Loading verified listings…</p>
        )}
      </div>
    </div>
  );
}

root.render(<Boot />);

// The front end reads all data through the single API (report §2.8.4).
loadCatalog()
  .then(() => {
    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </StrictMode>,
    );
  })
  .catch((err: unknown) =>
    root.render(<Boot error={err instanceof Error ? err.message : String(err)} />),
  );
