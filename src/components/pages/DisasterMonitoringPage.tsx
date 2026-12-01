import { ArrowRight, Info } from 'lucide-react';
import { DISASTER_SCENARIOS } from '../../data/scenarios';
import type {
  AffectedAreaRecord,
  DisasterScenario,
  IdentifiedLocationPoint,
  MapMarkerFeature,
  MultiAgentSystemState,
  ScenarioId,
  SiteRoute,
} from '../../types/disha';
import { GisSituationMap } from '../GisSituationMap';
import { ROUTE_PATHS } from '../PublicNavbar';
import { SeverityBar } from '../SeverityBar';
import { UnifiedReportCard } from '../UnifiedReportCard';

interface DisasterMonitoringPageProps {
  scenario: DisasterScenario;
  activeScenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  customMarkers: MapMarkerFeature[];
  orchestration: MultiAgentSystemState;
  locationAgentLocations: IdentifiedLocationPoint[];
  onAddCustomMarker: (marker: MapMarkerFeature) => Promise<void>;
  focusedArea: AffectedAreaRecord | null;
  focusNonce: number;
  onLocatePlaceOnMap: (loc: IdentifiedLocationPoint) => void;
  onNavigate: (route: SiteRoute) => void;
  onOpenDashboardSection: (section: 'overview' | 'agents' | 'map') => void;
}

export function DisasterMonitoringPage({
  scenario,
  activeScenarioId,
  onSelectScenario,
  customMarkers,
  orchestration,
  locationAgentLocations,
  onAddCustomMarker,
  focusedArea,
  focusNonce,
  onLocatePlaceOnMap,
  onNavigate,
  onOpenDashboardSection,
}: DisasterMonitoringPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Page Header & Scenario Switcher */}
      <div className="flex flex-col gap-5 border-b border-slate-800/90 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2 max-w-2xl">
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            01 · Disaster Monitoring
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
            Active Situation &amp; Geospatial Monitoring
          </h1>
          <p className="text-sm text-slate-400">
            Inspect active flood zones, wind-damaged corridors, blocked roads, relief centres, and
            affected place names synthesized by DISHA&apos;s Location Intelligence Agent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(['urban-flood', 'cyclone-damage'] as ScenarioId[]).map((id) => {
            const item = DISASTER_SCENARIOS[id];
            const active = activeScenarioId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectScenario(id)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-[#0D1626] text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {item.shortTitle}
              </button>
            );
          })}
          <a
            href={ROUTE_PATHS.dashboard}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('dashboard');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
          >
            <span>Open Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Honest Data Disclosure */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-[#091120] p-4 text-xs text-slate-300">
        <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-medium text-slate-100">
            Active Model: {scenario.name} · {scenario.regionLabel}
          </div>
          <p className="text-slate-400">
            Scenario markers and flood polygons represent{' '}
            <strong className="text-orange-300 font-medium">Simulated Demo</strong> competition
            baselines. Custom map markers, USGS earthquake feeds, and Gemini multi-agent outputs
            are clearly distinguished by provenance.
          </p>
        </div>
      </div>

      {/* Key Situation Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0D1626] p-5 space-y-2">
          <div className="text-xs text-slate-400">Affected Locations</div>
          <div className="font-display text-2xl font-bold text-slate-50 tabular-nums">
            {scenario.metrics.totalAffectedLocations}
          </div>
          <div className="text-[11px] text-slate-500">Mapped sites in {scenario.district}</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1626] p-5 space-y-2">
          <div className="text-xs text-slate-400">Est. Population Affected</div>
          <div className="font-display text-2xl font-bold text-slate-50 tabular-nums">
            {scenario.metrics.estimatedAffectedPopulation}
          </div>
          <div className="text-[11px] text-slate-500">Demographic estimate (Demo)</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1626] p-5 space-y-2">
          <div className="text-xs text-slate-400">Infrastructure &amp; Blocked Roads</div>
          <div className="font-display text-2xl font-bold text-orange-300 tabular-nums">
            {scenario.metrics.infrastructureDamageCount} / {scenario.metrics.blockedRoadsCount}
          </div>
          <div className="text-[11px] text-slate-500">Damaged assets / impassable links</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1626] p-5 space-y-2.5">
          <div className="text-xs text-slate-400">Situation Severity</div>
          <SeverityBar level={scenario.metrics.severity} compact />
          <div className="text-[11px] text-slate-500">
            {scenario.metrics.criticalResponseZones} critical response zones
          </div>
        </div>
      </div>

      {/* Interactive GIS Situation Map */}
      <section aria-label="Interactive GIS Disaster Map">
        <GisSituationMap
          scenario={scenario}
          customMarkers={customMarkers}
          orchestratedLocations={locationAgentLocations}
          onAddCustomMarker={onAddCustomMarker}
          focusedArea={focusedArea}
          focusNonce={focusNonce}
        />
      </section>

      {/* Unified Disaster Intelligence Report */}
      {orchestration.unifiedReport && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-slate-50">
              Latest Multi-Agent Unified Intelligence Summary
            </h2>
            <button
              type="button"
              onClick={() => onOpenDashboardSection('agents')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <span>Run Live Agent Pipeline in Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <UnifiedReportCard
            report={orchestration.unifiedReport}
            onLocatePlace={onLocatePlaceOnMap}
          />
        </section>
      )}
    </div>
  );
}
