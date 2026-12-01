import { ArrowRight } from 'lucide-react';
import { DISASTER_SCENARIOS } from '../../data/scenarios';
import type {
  AffectedAreaRecord,
  DisasterScenario,
  ImageryAnalysisResult,
  ScenarioId,
  SiteRoute,
} from '../../types/disha';
import { AffectedAreasPanel } from '../AffectedAreasPanel';
import { ROUTE_PATHS } from '../PublicNavbar';

interface AffectedAreasPageProps {
  scenario: DisasterScenario;
  activeScenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  latestAnalysis: ImageryAnalysisResult;
  areas: AffectedAreaRecord[];
  onAddArea: (area: AffectedAreaRecord) => Promise<void>;
  onUpdateArea: (id: string, patch: Partial<AffectedAreaRecord>) => Promise<void>;
  onSyncVerifiedDatasets: () => Promise<{ syncedCount: number; warnings: string[] }>;
  onViewOnMap: (area: AffectedAreaRecord) => void;
  onNavigate: (route: SiteRoute) => void;
}

export function AffectedAreasPage({
  scenario,
  activeScenarioId,
  onSelectScenario,
  latestAnalysis,
  areas,
  onAddArea,
  onUpdateArea,
  onSyncVerifiedDatasets,
  onViewOnMap,
  onNavigate,
}: AffectedAreasPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col gap-5 border-b border-slate-800/90 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2 max-w-2xl">
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            03 · Affected Areas Intelligence
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
            Verified &amp; AI-Identified Disaster Localities
          </h1>
          <p className="text-sm text-slate-400">
            Browse impacted villages, wards, towns, and districts with GPS reverse geocoding,
            damage verification status, USGS earthquake sync, and one-click GIS map locating.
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
            <span>Explore Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <AffectedAreasPanel
        scenario={scenario}
        latestAnalysis={latestAnalysis}
        areas={areas}
        onAddArea={onAddArea}
        onUpdateArea={onUpdateArea}
        onSyncVerifiedDatasets={onSyncVerifiedDatasets}
        onViewOnMap={onViewOnMap}
      />
    </div>
  );
}
