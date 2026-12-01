import {
  ArrowRight,
  Bot,
  LifeBuoy,
  Map as MapIcon,
  MapPinned,
  MessageSquare,
  Satellite,
  ShieldCheck,
} from 'lucide-react';
import { DISASTER_SCENARIOS } from '../../data/scenarios';
import type { ScenarioId, SiteRoute } from '../../types/disha';
import { ROUTE_PATHS } from '../PublicNavbar';

interface HomePageProps {
  activeScenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  onNavigate: (route: SiteRoute) => void;
  onOpenDashboardSection: (
    section: 'overview' | 'imagery' | 'affected-areas' | 'map' | 'agents' | 'petition' | 'resilience'
  ) => void;
}

const CAPABILITY_SECTIONS: Array<{
  num: string;
  route: SiteRoute;
  title: string;
  description: string;
  outcome: string;
  icon: typeof MapIcon;
  spanWide?: boolean;
}> = [
  {
    num: '01',
    route: 'monitoring',
    title: 'Disaster Monitoring & GIS Situation Map',
    description:
      'Track scenario flood polygons, damaged bridges, blocked arterial corridors, and emergency shelters on an interactive OpenStreetMap situation layer.',
    outcome: 'Live map inspection with affected locality names and triage priorities',
    icon: MapIcon,
    spanWide: true,
  },
  {
    num: '02',
    route: 'satellite',
    title: 'Satellite & UAV Damage Analysis',
    description:
      'Compare pre-event and post-event optical or SAR radar frames with Gemini Vision bounding-box detection and adapter-ready ISRO/Copernicus slots.',
    outcome: 'Structural, road, and water-extent detection on uploaded or baseline frames',
    icon: Satellite,
  },
  {
    num: '03',
    route: 'affected-areas',
    title: 'Affected Areas Verification',
    description:
      'Identify villages, wards, towns, and districts via EXIF photo GPS or reverse geocoding, separating independently verified records from AI estimates.',
    outcome: 'Searchable locality directory linked directly to GIS coordinates',
    icon: MapPinned,
  },
  {
    num: '04',
    route: 'assistant',
    title: 'AI Disaster Safety Assistant',
    description:
      'Converse with a verified Gemini-powered safety assistant in English or Tamil for floods, cyclones, earthquakes, landslides, and multi-turn follow-ups.',
    outcome: 'Immediate, actionable safety steps alongside India 112 emergency guidance',
    icon: MessageSquare,
  },
  {
    num: '05',
    route: 'resources',
    title: 'Emergency Resources & Citizen Action',
    description:
      'Access NDMA/SDMA helpline directories, hazard preparedness checklists, and evidence-grounded multilingual government petitions ready for PDF export.',
    outcome: 'Bridges immediate household readiness with formal civic escalation',
    icon: LifeBuoy,
    spanWide: true,
  },
];

const AGENT_PIPELINE_SUMMARY = [
  {
    step: '01',
    name: 'Satellite Analysis Agent',
    role: 'Screens optical, SAR, and drone imagery for inundation zones and structural anomalies.',
  },
  {
    step: '02',
    name: 'Damage Assessment Agent',
    role: 'Classifies impact into Low, Medium, or High tiers across buildings, roads, and infrastructure.',
  },
  {
    step: '03',
    name: 'Location Intelligence Agent',
    role: 'Maps affected locality names and coordinates directly onto the interactive GIS map.',
  },
  {
    step: '04',
    name: 'Disaster Response Agent',
    role: 'Generates evacuation corridors, relief staging guidance, and citizen safety steps.',
  },
  {
    step: '05',
    name: 'Orchestrator Agent',
    role: 'Coordinates all four agents and compiles the Unified Disaster Intelligence Report.',
  },
];

export function HomePage({
  activeScenarioId,
  onSelectScenario,
  onNavigate,
  onOpenDashboardSection,
}: HomePageProps) {
  const scenarios = Object.values(DISASTER_SCENARIOS);

  const handleRouteLink = (e: React.MouseEvent, route: SiteRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <div className="bg-[#070D18] text-slate-100">
      {/* 1. Hero Section */}
      <section className="border-b border-slate-800/80">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-300">
                DISHA · Disaster Intelligence, Surveillance &amp; Humanitarian Action
              </div>

              <h1
                className="font-display font-bold tracking-tight text-slate-50 leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
              >
                From satellite and drone imagery to coordinated disaster relief.
              </h1>

              <p className="text-base leading-relaxed text-slate-300 max-w-xl">
                DISHA is a full-stack disaster assessment and response platform that turns
                aerial imagery and geospatial datasets into mapped affected localities, multi-agent
                damage reports, bilingual citizen safety guidance, and evidence-backed government
                petitions.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <a
                  href={ROUTE_PATHS.dashboard}
                  onClick={(e) => handleRouteLink(e, 'dashboard')}
                  className="inline-flex items-center gap-2.5 rounded-lg bg-cyan-500 px-6 py-3.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                >
                  <span>Explore Dashboard</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </a>

                <a
                  href={ROUTE_PATHS.monitoring}
                  onClick={(e) => handleRouteLink(e, 'monitoring')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0D1626] px-5 py-3.5 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap"
                >
                  <span>View Disaster Monitoring</span>
                </a>
              </div>

              <div className="border-t border-slate-800/90 pt-5 text-xs text-slate-400 flex flex-wrap items-center gap-x-5 gap-y-2">
                <span>Five-Agent AI Orchestrator</span>
                <span aria-hidden="true" className="text-slate-700">·</span>
                <span>OpenStreetMap GIS Mapping</span>
                <span aria-hidden="true" className="text-slate-700">·</span>
                <span>English &amp; Tamil Safety Assistant</span>
              </div>
            </div>

            {/* Hero Visual Composite */}
            <div className="lg:col-span-6 space-y-3">
              <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0D1626]">
                <div className="aspect-video w-full overflow-hidden bg-slate-900">
                  <img
                    src="/src/assets/images/flood_after_satellite_1796099612885.jpg"
                    alt="Simulated optical satellite view showing flooded urban road corridors and residential blocks in the Velachery basin"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-slate-800 px-4 py-3 text-xs">
                  <span className="font-medium text-slate-200">
                    Optical Post-Flood Assessment Frame
                  </span>
                  <span className="font-mono text-[11px] text-orange-300">
                    Simulated Demo
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#0D1626]">
                  <div className="aspect-[16/9] w-full overflow-hidden bg-slate-900">
                    <img
                      src="/src/assets/images/sar_flood_radar_1796099615044.jpg"
                      alt="Simulated synthetic aperture radar backscatter floodwater mask"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="px-3 py-2 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                    <span className="truncate">SAR Floodwater Mask</span>
                    <span className="font-mono text-slate-500 shrink-0">Radar</span>
                  </div>
                </div>

                <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#0D1626]">
                  <div className="aspect-[16/9] w-full overflow-hidden bg-slate-900">
                    <img
                      src="/src/assets/images/cyclone_after_drone_1796099612754.jpg"
                      alt="Simulated coastal UAV damage survey showing roof tearing and utility corridor debris"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="px-3 py-2 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                    <span className="truncate">Coastal UAV Corridor Survey</span>
                    <span className="font-mono text-slate-500 shrink-0">Drone</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Platform Capabilities & Public Modules (Asymmetric Grid) */}
      <section className="border-b border-slate-800/80 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="space-y-2 max-w-2xl">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Platform Architecture
              </div>
              <h2
                className="font-display text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                Five dedicated public portals connected to one command workspace.
              </h2>
            </div>
            <p className="text-sm text-slate-400 max-w-md">
              Inspect disaster-affected localities, test AI imagery screening, consult safety
              protocols, or enter the full operational command dashboard.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-6">
            {CAPABILITY_SECTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.route}
                  href={ROUTE_PATHS[item.route]}
                  onClick={(e) => handleRouteLink(e, item.route)}
                  className={`group flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0D1626] p-6 transition-colors hover:border-cyan-500/50 hover:bg-[#101C30] ${
                    item.spanWide ? 'md:col-span-3' : 'md:col-span-2'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-cyan-400">
                        {item.num}
                      </span>
                      <Icon className="h-5 w-5 text-slate-400 transition-colors group-hover:text-cyan-300" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-display text-lg font-semibold text-slate-50 group-hover:text-cyan-200 transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-400">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-800/80 pt-4 text-xs">
                    <span className="text-slate-400 truncate pr-3">{item.outcome}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-cyan-300 shrink-0">
                      Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Multi-Agent Intelligence Pipeline */}
      <section className="border-b border-slate-800/80 bg-[#091120] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-orange-300">
                <Bot className="h-4 w-4" />
                <span>Coordinated Multi-Agent Reasoning</span>
              </div>
              <h2
                className="font-display text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                Specialized AI agents structured around an explicit Orchestrator.
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Instead of relying on a single unstructured prompt, DISHA separates satellite
                anomaly screening, Low/Medium/High damage classification, coordinate mapping, and
                response planning—producing a transparent audit trail and Unified Disaster Report.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onOpenDashboardSection('agents')}
                  className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20 cursor-pointer"
                >
                  <span>Run Five-Agent Pipeline in Dashboard</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-800/90 rounded-xl border border-slate-800 bg-[#0D1626]">
              {AGENT_PIPELINE_SUMMARY.map((agent) => (
                <div
                  key={agent.step}
                  className="flex flex-col gap-1.5 px-5 py-4 sm:flex-row sm:items-center sm:gap-5"
                >
                  <div className="font-mono text-xs font-semibold text-cyan-400 shrink-0 tabular-nums">
                    AGENT {agent.step}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-sm font-semibold text-slate-100">
                      {agent.name}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{agent.role}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Demonstration Scenarios Snapshot */}
      <section className="border-b border-slate-800/80 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Active Demonstration Scenarios
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-50">
                Pre-configured Indian disaster response models
              </h2>
            </div>
            <span className="font-mono text-xs text-orange-300">
              Clearly Labeled Simulated Demo Datasets
            </span>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {scenarios.map((item) => {
              const isSelected = activeScenarioId === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between rounded-xl border p-6 transition-colors ${
                    isSelected
                      ? 'border-cyan-500/60 bg-[#0F1B2E]'
                      : 'border-slate-800 bg-[#0D1626]'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-mono text-orange-300">Simulated Demo</span>
                      <span className="text-slate-400">
                        {item.district}, {item.state}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-display text-xl font-bold text-slate-50">
                        {item.name}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-400">
                        {item.overviewBrief}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-3 border-t border-slate-800/90 pt-4">
                      <div>
                        <div className="text-[11px] text-slate-400">Affected Sites</div>
                        <div className="font-display text-lg font-bold text-slate-100 tabular-nums">
                          {item.metrics.totalAffectedLocations}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Est. Population</div>
                        <div className="font-display text-lg font-bold text-slate-100 tabular-nums">
                          {item.metrics.estimatedAffectedPopulation}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Blocked Roads</div>
                        <div className="font-display text-lg font-bold text-orange-300 tabular-nums">
                          {item.metrics.blockedRoadsCount}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectScenario(item.id);
                        onNavigate('monitoring');
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 cursor-pointer"
                    >
                      <span>Inspect on Monitoring Map</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectScenario(item.id);
                        onNavigate('dashboard');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:text-cyan-200 cursor-pointer"
                    >
                      <span>Load in Command Dashboard</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Final Action Callout */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 rounded-xl border border-slate-800 bg-[#0D1626] p-8 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Ready for Command Operations &amp; Citizen Assistance</span>
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-50">
                Launch the DISHA Disaster Intelligence Dashboard
              </h2>
              <p className="text-sm text-slate-400">
                Access the unified command workspace with live AI vision analysis, interactive GIS
                mapping, the 5-agent orchestrator, 8-language government petition PDF export, and
                resilience planning.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href={ROUTE_PATHS.dashboard}
                onClick={(e) => handleRouteLink(e, 'dashboard')}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
              >
                <span>Explore Dashboard</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </a>
              <a
                href={ROUTE_PATHS.assistant}
                onClick={(e) => handleRouteLink(e, 'assistant')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white whitespace-nowrap"
              >
                <span>Ask AI Assistant</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
