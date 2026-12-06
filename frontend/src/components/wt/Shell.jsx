import { Link, NavLink } from "react-router-dom";
import { UserButton } from "@clerk/react";
import { Logo } from "@/components/wt/ui";

const links = [
  { to: "/app", label: "Mission", id: "nav-mission", end: true },
  { to: "/app/gap", label: "Reality Check", id: "nav-gap" },
  { to: "/app/profile", label: "Verified Profile", id: "nav-profile" },
];

export default function Shell({ children }) {
  return (
    <div className="min-h-screen bg-white font-body text-navy">
      <header className="sticky top-0 z-30 border-b border-navy-100 bg-white/90 backdrop-blur">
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
                    `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${isActive ? "bg-navy-50 text-navy" : "text-navy-500 hover:text-navy"}`
                  }
                >
                  {l.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <UserButton />
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-navy-100 px-3 py-1 sm:hidden">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-navy-500">{l.label}</Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
    </div>
  );
}
