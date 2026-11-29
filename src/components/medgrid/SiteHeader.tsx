import { Link } from "@tanstack/react-router";
import { Siren } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/treatments", label: "Treatments" },
  { to: "/hospitals", label: "Hospitals" },
  { to: "/compare", label: "Compare" },
  { to: "/quote", label: "Free quote" },
  { to: "/synopsis", label: "Synopsis" },
  { to: "/travel", label: "Travel help" },
  { to: "/admin", label: "Admin" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link to="/" className="flex items-center gap-2 font-display text-xl font-semibold text-primary">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-sm text-primary-foreground">
            M
          </span>
          MedGrid
        </Link>
        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} label={n.label} />
          ))}
        </nav>
        <Link
          to="/sos"
          aria-label="SOS emergency"
          data-testid="header-sos"
          className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-sos px-4 text-sm font-extrabold uppercase tracking-widest text-sos-foreground shadow-sos animate-pulse-ring hover:bg-sos/90"
        >
          <Siren className="size-4" aria-hidden />
          SOS
        </Link>
      </div>
      <nav
        className="flex gap-1 overflow-x-auto border-t px-3 py-1.5 md:hidden"
        aria-label="Main mobile"
      >
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} label={n.label} />
        ))}
      </nav>
    </header>
  );
}

function NavLink({ to, label }: { to: (typeof NAV)[number]["to"]; label: string }) {
  return (
    <Link
      to={to}
      className={cn(
        "whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
      )}
      activeProps={{ className: "bg-secondary text-secondary-foreground" }}
    >
      {label}
    </Link>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t bg-muted/60">
      <div className="mx-auto max-w-6xl space-y-2 px-4 py-6 text-xs text-muted-foreground">
        <p>
          Demo build. All hospitals, doctors, practitioners and prices are placeholder data. Prices are
          assumptions. Bed availability, payments, ambulance GPS, the ER board and quote submission are
          simulated.
        </p>
        <p>MedGrid gives information, not medical advice or diagnosis.</p>
      </div>
    </footer>
  );
}
