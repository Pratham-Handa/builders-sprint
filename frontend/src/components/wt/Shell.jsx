import { Link, NavLink } from "react-router-dom";
import { UserButton } from "@clerk/react";
import { Logo } from "@/components/wt/ui";
import { Tour, TourStart } from "@/components/wt/Tour";
import EventBell from "@/components/wt/EventBell";

const links = [
  { to: "/app", label: "Mission", id: "nav-mission", end: true },
  { to: "/app/gap", label: "Reality Check", id: "nav-gap" },
  { to: "/app/learn", label: "Learn", id: "nav-learn" },
  { to: "/events", label: "Events", id: "nav-events" },
  { to: "/opportunities", label: "Opportunities", id: "nav-opportunities" },
  { to: "/app/profile", label: "Verified Profile", id: "nav-profile" },
];

export default function Shell({ children }) {
  return (
    <div className="min-h-screen bg-[#FFFEFA] font-body text-ink">
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Logo to="/app" />
            <nav className="hidden gap-1 sm:flex">
              {links.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  data-testid={l.id}
                  className={({ isActive }) =>
                    `rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${isActive ? "bg-sun text-ink" : "text-navy-500 hover:bg-navy-50 hover:text-ink"}`
                  }
                >
                  {l.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3"><TourStart className="btn-ghost !hidden whitespace-nowrap !px-3 !py-1.5 text-sm md:!inline-flex" /><EventBell /><UserButton /></div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-navy-100 px-3 py-1 sm:hidden">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-navy-500">{l.label}</Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 pb-40 sm:px-6 sm:py-10">{children}</main>
      <Tour />
    </div>
  );
}
