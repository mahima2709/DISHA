import { ArrowRight, Layers, ShieldAlert } from 'lucide-react';
import { DISASTER_SCENARIOS, ISRO_INTEGRATION_PROVIDERS } from '../../data/scenarios';
import type {
  AffectedAreaRecord,
  DisasterScenario,
  ImageryAnalysisResult,
  ScenarioId,
  SiteRoute,
} from '../../types/disha';
import { ImageryAnalysis } from '../ImageryAnalysis';
import { ROUTE_PATHS } from '../PublicNavbar';

interface SatelliteAnalysisPageProps {
  scenario: DisasterScenario;
  activeScenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  analysis: ImageryAnalysisResult;
  onAnalysisUpdate: (next: ImageryAnalysisResult) => void;
  onPinToMap: (analysis: ImageryAnalysisResult) => void;
  onIdentifyAffectedArea: (area: AffectedAreaRecord) => Promise<void>;
  onNavigate: (route: SiteRoute) => void;
  onOpenDashboardSection: (section: 'agents' | 'imagery') => void;
}

export function SatelliteAnalysisPage({
  scenario,
  activeScenarioId,
  onSelectScenario,
  analysis,
  onAnalysisUpdate,
  onPinToMap,
  onIdentifyAffectedArea,
  onNavigate,
  onOpenDashboardSection,
}: SatelliteAnalysisPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-slate-800/90 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2 max-w-2xl">
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            02 · Satellite &amp; Drone Analysis
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
            Optical, SAR &amp; UAV Damage Screening
          </h1>
          <p className="text-sm text-slate-400">
            Compare pre-event and post-event aerial frames, inspect AI bounding-box detections,
            or upload your own satellite or drone photo for live Gemini Vision analysis.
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

      {/* Interactive Imagery Analysis Workspace */}
      <ImageryAnalysis
        scenario={scenario}
        analysis={analysis}
        onAnalysisUpdate={onAnalysisUpdate}
        onPinToMap={onPinToMap}
        onSendToAgents={() => onOpenDashboardSection('agents')}
        onIdentifyAffectedArea={onIdentifyAffectedArea}
      />

      {/* Earth Observation Adapter Readiness Disclosure */}
      <section className="rounded-xl border border-slate-800 bg-[#091120] p-6 space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-cyan-400 shrink-0" />
            <h2 className="font-display text-lg font-bold text-slate-50">
              Earth Observation Data Source Adapters
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-orange-300">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>No live ISRO or UAV telemetry feed connected by default</span>
          </span>
        </div>

        <p className="text-xs leading-relaxed text-slate-400 max-w-3xl">
          DISHA is structured to ingest authorized Indian and open Earth Observation feeds when
          institutional credentials are configured. Until an institutional token is supplied,
          built-in scenario imagery operates strictly in{' '}
          <strong className="text-slate-200 font-medium">Simulated Demo</strong> mode while user
          uploads run live Gemini Vision detection.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          {ISRO_INTEGRATION_PROVIDERS.map((provider) => (
            <div
              key={provider.name}
              className="rounded-lg border border-slate-800 bg-[#0D1626] p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="font-display text-sm font-semibold text-slate-100">
                  {provider.name}
                </div>
                <span className="font-mono text-[11px] text-amber-300 shrink-0">
                  {provider.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{provider.purpose}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-slate-500">
                <span>Auth: {provider.authMethod}</span>
                <span>·</span>
                <span>Class: {provider.dataClass}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
