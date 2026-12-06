import { Link } from "react-router-dom";
import { Show } from "@clerk/react";
import { Logo } from "@/components/wt/ui";

export default function PublicHeader() {
  return (
    <header className="border-b-2 border-ink bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <Link to="/events" data-testid="hdr-events-link" className="rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-navy-50">Events</Link>
          <Link to="/opportunities" data-testid="hdr-opps-link" className="rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-navy-50">Opps<span className="hidden sm:inline">ortunities</span></Link>
          <Show when="signed-out"><Link to="/sign-in" className="rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-navy-50 whitespace-nowrap">Sign in</Link></Show>
          <Show when="signed-in"><Link to="/app" data-testid="hdr-open-app" className="btn-ghost !py-1.5 text-sm">Open app</Link></Show>
        </div>
      </div>
    </header>
  );
}
