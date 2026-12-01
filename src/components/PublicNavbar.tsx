import { ArrowRight, Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { SiteRoute } from '../types/disha';

interface PublicNavbarProps {
  activeRoute: SiteRoute;
  onNavigate: (route: SiteRoute) => void;
}

export const ROUTE_PATHS: Record<SiteRoute, string> = {
  home: '/',
  monitoring: '/monitoring',
  satellite: '/satellite',
  'affected-areas': '/affected-areas',
  assistant: '/assistant',
  resources: '/resources',
  dashboard: '/dashboard',
};

const NAV_LINKS: Array<{ route: SiteRoute; label: string }> = [
  { route: 'home', label: 'Home' },
  { route: 'monitoring', label: 'Monitoring' },
  { route: 'satellite', label: 'Satellite' },
  { route: 'affected-areas', label: 'Affected Areas' },
  { route: 'assistant', label: 'AI Assistant' },
  { route: 'resources', label: 'Resources' },
];

export function PublicNavbar({ activeRoute, onNavigate }: PublicNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (e: React.MouseEvent, route: SiteRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#070D18]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark (Single line, zero subtitle/pill clutter) */}
        <a
          href={ROUTE_PATHS.home}
          onClick={(e) => handleLinkClick(e, 'home')}
          className="inline-flex items-center gap-2.5 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded-md"
        >
          <svg
            viewBox="0 0 32 32"
            className="h-7 w-7 shrink-0 text-cyan-400"
            fill="none"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="28" height="28" rx="6" stroke="currentColor" strokeWidth="1.75" />
            <circle cx="16" cy="16" r="6" stroke="#38bdf8" strokeWidth="1.5" />
            <path d="M16 5v4M16 23v4M5 16h4M23 16h4" stroke="#f97316" strokeWidth="1.75" strokeLinecap="round" />
            <circle cx="16" cy="16" r="2" fill="#22d3ee" />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap">
            DISHA
          </span>
        </a>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Website Navigation">
          {NAV_LINKS.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <a
                key={item.route}
                href={ROUTE_PATHS[item.route]}
                onClick={(e) => handleLinkClick(e, item.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-cyan-300' : 'text-slate-300 hover:text-slate-50'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-cyan-400"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary CTA + Mobile Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={ROUTE_PATHS.dashboard}
            onClick={(e) => handleLinkClick(e, 'dashboard')}
            className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
          >
            <span>Explore Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="inline-flex items-center justify-center rounded-lg border border-slate-800 p-2 text-slate-300 transition-colors hover:border-slate-700 hover:text-white lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-800 bg-[#091120] px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-1" aria-label="Mobile Website Navigation">
            {NAV_LINKS.map((item) => {
              const isActive = activeRoute === item.route;
              return (
                <a
                  key={item.route}
                  href={ROUTE_PATHS[item.route]}
                  onClick={(e) => handleLinkClick(e, item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <div className="pt-2">
              <a
                href={ROUTE_PATHS.dashboard}
                onClick={(e) => handleLinkClick(e, 'dashboard')}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <span>Explore Dashboard</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
