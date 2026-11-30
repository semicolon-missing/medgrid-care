import { Link } from "@tanstack/react-router";
import { LogIn, ShieldCheck, User } from "lucide-react";
import { useSession } from "@/lib/session";
import { data } from "@/data";

const NAV = [
  { to: "/treatments", label: "Treatments" },
  { to: "/hospitals", label: "Hospitals" },
  { to: "/ayush", label: "AYUSH" },
  { to: "/compare", label: "Compare" },
  { to: "/quote", label: "Free quote" },
  { to: "/synopsis", label: "Synopsis" },
  { to: "/travel", label: "Travel" },
  { to: "/about", label: "How it works" },
] as const;

export function SiteHeader() {
  const session = useSession();
  return (
    <header className="no-print sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 font-display text-xl font-semibold text-primary"
        >
          <span className="grid size-7 place-items-center rounded-md bg-primary text-sm text-primary-foreground">
            M
          </span>
          MedGrid
        </Link>
        <nav className="ml-2 hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} label={n.label} />
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {session.role === "staff" ? (
            <Link to="/admin" className={pill}>
              <ShieldCheck className="size-4" aria-hidden />
              <span className="hidden sm:inline">Coordinator</span>
            </Link>
          ) : session.role === "patient" ? (
            <Link to="/profile" className={pill}>
              <User className="size-4" aria-hidden />
              <span className="hidden max-w-28 truncate sm:inline">
                {session.patient.name.split(" ")[0]}
              </span>
            </Link>
          ) : (
            <Link to="/login" className={pill}>
              <LogIn className="size-4" aria-hidden />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          )}
        </div>
      </div>
      <nav
        className="flex gap-1 overflow-x-auto border-t px-3 py-1.5 lg:hidden"
        aria-label="Main mobile"
      >
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} label={n.label} />
        ))}
      </nav>
    </header>
  );
}

const pill =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted";

function NavLink({ to, label }: { to: (typeof NAV)[number]["to"]; label: string }) {
  return (
    <Link
      to={to}
      className="whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      activeProps={{ className: "bg-secondary text-secondary-foreground" }}
    >
      {label}
    </Link>
  );
}

export function SiteFooter() {
  return (
    <footer className="no-print mt-16 border-t bg-muted/60">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-xs text-muted-foreground md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-2">
          <p className="font-display text-base font-semibold text-foreground">
            MedGrid · Plan · Book · Heal
          </p>
          <p>
            B.Tech project, Department of Computer Science &amp; Engineering, Faculty of Technology,
            University of Delhi.
          </p>
          <p>
            Listings, doctors, prices and capacity bands are sample data for demonstration. Prices
            are assumptions until a hospital confirms them. MedGrid gives information, not medical
            advice; it never diagnoses.
          </p>
        </div>
        <div className="space-y-1.5">
          <p className="font-semibold text-foreground">Modules</p>
          <p>
            <Link to="/treatments" className="hover:underline">
              Discover
            </Link>
          </p>
          <p>
            <Link to="/quote" className="hover:underline">
              Quotes
            </Link>
          </p>
          <p>
            <Link to="/synopsis" className="hover:underline">
              Synopsis
            </Link>
          </p>
          <p>
            <Link to="/about" className="hover:underline">
              How MedGrid works
            </Link>
          </p>
        </div>
        <div className="space-y-1.5">
          <p className="font-semibold text-foreground">In an emergency in India</p>
          <p>
            Call {data.meta.emergency.number} ({data.meta.emergency.label}). MedGrid is not an
            emergency service.
          </p>
          <p className="pt-2">
            <Link to="/admin" className="hover:underline">
              Coordinator console
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
