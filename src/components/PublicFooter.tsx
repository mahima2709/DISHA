import type { SiteRoute } from '../types/disha';
import { ROUTE_PATHS } from './PublicNavbar';

interface PublicFooterProps {
  onNavigate: (route: SiteRoute) => void;
}

const FOOTER_SECTIONS: Array<{ route: SiteRoute; label: string }> = [
  { route: 'home', label: 'Home' },
  { route: 'monitoring', label: 'Disaster Monitoring' },
  { route: 'satellite', label: 'Satellite Analysis' },
  { route: 'affected-areas', label: 'Affected Areas' },
  { route: 'assistant', label: 'AI Disaster Assistant' },
  { route: 'resources', label: 'Emergency Resources' },
  { route: 'dashboard', label: 'Command Dashboard' },
];

export function PublicFooter({ onNavigate }: PublicFooterProps) {
  const handleLinkClick = (e: React.MouseEvent, route: SiteRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <footer className="border-t border-slate-800/90 bg-[#091120] text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <svg
                viewBox="0 0 32 32"
                className="h-6 w-6 shrink-0 text-cyan-400"
                fill="none"
                aria-hidden="true"
              >
                <rect x="2" y="2" width="28" height="28" rx="6" stroke="currentColor" strokeWidth="1.75" />
                <circle cx="16" cy="16" r="6" stroke="#38bdf8" strokeWidth="1.5" />
                <path d="M16 5v4M16 23v4M5 16h4M23 16h4" stroke="#f97316" strokeWidth="1.75" strokeLinecap="round" />
                <circle cx="16" cy="16" r="2" fill="#22d3ee" />
              </svg>
              <span className="font-display text-base font-bold tracking-tight text-slate-50">
                DISHA
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400 max-w-md">
              Disaster Intelligence, Surveillance &amp; Humanitarian Action — an AI-assisted
              geospatial assessment, multi-agent coordination, and public safety portal.
            </p>
            <p className="text-xs text-slate-500">
              Life-threatening emergencies in India: call <strong className="text-orange-300 font-semibold">112</strong> (National Emergency Response) or <strong className="text-slate-300 font-semibold">1078</strong> (NDMA).
            </p>
          </div>

          <div className="md:col-span-4 space-y-3">
            <div className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
              Platform Sections
            </div>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {FOOTER_SECTIONS.map((item) => (
                <li key={item.route}>
                  <a
                    href={ROUTE_PATHS[item.route]}
                    onClick={(e) => handleLinkClick(e, item.route)}
                    className="text-slate-400 transition-colors hover:text-cyan-300"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <div className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
              Data Integrity Disclosure
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Baseline scenario imagery and sample metrics are labeled{' '}
              <span className="text-slate-200 font-medium">Simulated Demo</span>. Live AI
              detections, USGS seismic sync, and OpenStreetMap reverse geocoding run on demand.
              ISRO Bhuvan and EOS-04 connectors operate in adapter-ready mode until institutional
              tokens are configured.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div>DISHA · Disaster Intelligence, Surveillance &amp; Humanitarian Action</div>
          <div>Public Readiness Portal &amp; Emergency Command Workspace</div>
        </div>
      </div>
    </footer>
  );
}
