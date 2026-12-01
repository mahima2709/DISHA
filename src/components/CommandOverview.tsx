import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  Compass,
  Database,
  FileText,
  Layers,
  Loader2,
  Map as MapIcon,
  MapPin,
  Network,
  Satellite,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { ISRO_INTEGRATION_PROVIDERS } from '../data/scenarios';
import type {
  AffectedAreaRecord,
  DisasterScenario,
  IdentifiedLocationPoint,
  ImageryAnalysisResult,
  MultiAgentSystemState,
  NavSection,
  ScenarioId,
} from '../types/disha';
import { SeverityBar } from './SeverityBar';
import { getDamageBadgeClasses, UnifiedReportCard } from './UnifiedReportCard';

interface CommandOverviewProps {
  scenario: DisasterScenario;
  activeScenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  onNavigate: (section: NavSection) => void;
  latestAnalysis: ImageryAnalysisResult;
  orchestration: MultiAgentSystemState;
  geminiConfigured: boolean | null;
  approvedPetitionsCount: number;
  customMarkersCount: number;
  affectedAreas: AffectedAreaRecord[];
  onViewAreaOnMap: (area: AffectedAreaRecord) => void;
  onLocateOrchestratedPlace: (loc: IdentifiedLocationPoint) => void;
}

export function CommandOverview({
  scenario,
  activeScenarioId,
  onSelectScenario,
  onNavigate,
  latestAnalysis,
  orchestration,
  geminiConfigured,
  approvedPetitionsCount,
  customMarkersCount,
  affectedAreas,
  onViewAreaOnMap,
  onLocateOrchestratedPlace,
}: CommandOverviewProps) {
  const agents = orchestration.agents;
  const completedAgents = agents.filter((a) => a.status === 'completed').length;
  const totalLocations = scenario.metrics.totalAffectedLocations + customMarkersCount;
  const damageAgent = agents.find((a) => a.agentId === 'damage-assessment');
  const activeDamageClass =
    orchestration.unifiedReport?.overallDamageLevel || damageAgent?.damageLevel || 'High';

  const kpiCards = [
    {
      label: 'Total Affected Locations',
      value: String(totalLocations),
      meta: customMarkersCount > 0 ? `Includes ${customMarkersCount} field-added` : 'Mapped hazard sites',
      provenance: customMarkersCount > 0 ? 'Simulated Demo · Observed' : 'Simulated Demo',
    },
    {
      label: 'Estimated Affected Population',
      value: scenario.metrics.estimatedAffectedPopulation,
      meta: 'Polygon demographic model',
      provenance: 'Estimated',
    },
    {
      label: 'Infrastructure Damage Detected',
      value: String(
        latestAnalysis.isDemonstration
          ? scenario.metrics.infrastructureDamageCount
          : Math.max(scenario.metrics.infrastructureDamageCount, latestAnalysis.detections.length)
      ),
      meta: `${latestAnalysis.detections.length} features in active frame`,
      provenance: latestAnalysis.provenance,
    },
    {
      label: 'Blocked Roads',
      value: String(scenario.metrics.blockedRoadsCount),
      meta: `${scenario.mapBlockedRoads.length} primary arteries mapped`,
      provenance: 'Simulated Demo',
    },
    {
      label: 'Critical Response Zones',
      value: String(scenario.metrics.criticalResponseZones),
      meta: 'Priority rescue & clearance sectors',
      provenance: 'Estimated',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Operational Brief & Scenario Switcher */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-400">
              <span>Emergency Operations Command</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">{scenario.regionLabel}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-amber-400">Synthetic Demonstration Mode Active</span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl text-balance">
              {scenario.name}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              {scenario.overviewBrief}
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:flex-row lg:flex-col shrink-0">
            <span className="text-xs font-medium text-slate-400">Switch Demonstration Scenario</span>
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#070D18] p-1">
              <button
                type="button"
                onClick={() => onSelectScenario('urban-flood')}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeScenarioId === 'urban-flood'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Scenario A: Urban Flood
              </button>
              <button
                type="button"
                onClick={() => onSelectScenario('cyclone-damage')}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeScenarioId === 'cyclone-damage'
                    ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Scenario B: Cyclone Damage
              </button>
            </div>
          </div>
        </div>

        {/* Severity Scale + Operational Telemetry */}
        <div className="mt-6 grid gap-6 border-t border-slate-800/80 pt-5 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SeverityBar level={latestAnalysis.isDemonstration ? scenario.metrics.severity : latestAnalysis.overallSeverity} />
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-6">
            <div>
              <div className="text-xs text-slate-400">System Readiness</div>
              <div className="mt-1 text-sm font-semibold text-emerald-400">Operational</div>
              <div className="mt-0.5 text-xs text-slate-500">Backend &amp; GIS active</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Data Source Mode</div>
              <div className="mt-1 text-sm font-semibold text-slate-100">
                {latestAnalysis.isDemonstration ? 'Synthetic Demo' : 'User Upload + Demo'}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">ISRO/Bhuvan adapter ready</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">AI Vision Engine</div>
              <div className="mt-1 text-sm font-semibold text-cyan-300">
                {geminiConfigured === false ? 'Key Required' : 'Gemini 4 Ready'}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {completedAgents}/5 agents complete
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Verified Petitions</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {approvedPetitionsCount} Recorded
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Human-gated export</div>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Core Dashboard KPIs */}
      <section aria-label="Disaster Impact Summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#0D1626] p-5"
            >
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-400">{card.label}</div>
                <div className="font-mono text-3xl font-semibold tracking-tight text-slate-50 tabular-nums">
                  {card.value}
                </div>
              </div>
              <div className="mt-4 space-y-1 border-t border-slate-800/70 pt-3">
                <div className="text-xs text-slate-300">{card.meta}</div>
                <div className="text-xs text-slate-500">Source: {card.provenance}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Multi-Agent Orchestrator Status & Unified Report */}
      <section className="space-y-4">
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-400">
                <Network className="h-3.5 w-3.5" />
                <span>Multi-Agent AI Coordination</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${getDamageBadgeClasses(
                    activeDamageClass
                  )}`}
                >
                  {activeDamageClass} Damage Tier
                </span>
              </div>
              <h2 className="mt-1 font-display text-lg font-semibold text-slate-50">
                Agent Orchestrator Status
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Open Multi-Agent Console
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {agents.map((agent) => (
              <div
                key={agent.agentId}
                className="rounded-lg border border-slate-800 bg-[#070D18] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-cyan-400">
                    AGENT 0{agent.agentNumber}
                  </span>
                  {agent.status === 'completed' && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  )}
                  {agent.status === 'running' && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400 shrink-0" />
                  )}
                  {agent.status === 'error' && (
                    <AlertTriangle className="h-3.5 w-3.5 text-orange-400 shrink-0" />
                  )}
                  {agent.status === 'idle' && (
                    <CircleDashed className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  )}
                </div>
                <div className="mt-1 font-semibold text-slate-100 truncate">
                  {agent.title}
                </div>
                <div className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                  {agent.summary}
                </div>
              </div>
            ))}
          </div>
        </div>

        {orchestration.unifiedReport && (
          <UnifiedReportCard
            report={orchestration.unifiedReport}
            onLocatePlace={onLocateOrchestratedPlace}
            compact
          />
        )}
      </section>

      {/* Two-Column Action & Snapshot Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Left: Imagery Snapshot & Module Launchers */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#0D1626] p-6 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-50">
                  Active Aerial &amp; Satellite Evidence Frame
                </h2>
                <p className="text-xs text-slate-400">
                  {latestAnalysis.sourceName} · {latestAnalysis.sensorMode} Sensor · {latestAnalysis.provenance}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('imagery')}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Satellite className="h-3.5 w-3.5" />
                Open Imagery Analysis
              </button>
            </div>

            <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-[#070D18]">
              <img
                src={scenario.imagery.afterOpticalUrl}
                alt={scenario.imagery.afterLabel}
                referrerPolicy="no-referrer"
                className="h-64 w-full object-cover"
              />
              <div className="bg-gradient-to-t from-[#070D18]/95 via-[#070D18]/60 to-transparent p-4 sm:absolute sm:inset-x-0 sm:bottom-0">
                <p className="text-xs leading-relaxed text-slate-200">
                  {latestAnalysis.summary}
                </p>
              </div>
            </div>
          </div>

          {/* Quick Module Links */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="group flex items-center justify-between rounded-lg border border-slate-800 bg-[#091120] p-3.5 text-left transition-colors hover:border-cyan-500/50 cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <MapIcon className="h-3.5 w-3.5 text-cyan-400" />
                  GIS Situation Map
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {scenario.mapMarkers.length + customMarkersCount} markers · {scenario.mapPolygons.length} zones
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-cyan-400" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="group flex items-center justify-between rounded-lg border border-slate-800 bg-[#091120] p-3.5 text-left transition-colors hover:border-blue-500/50 cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                  Five AI Agents
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {completedAgents}/5 stages ready
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-400" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('petition')}
              className="group flex items-center justify-between rounded-lg border border-slate-800 bg-[#091120] p-3.5 text-left transition-colors hover:border-orange-500/50 cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <FileText className="h-3.5 w-3.5 text-orange-400" />
                  Petition Generator
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  8 Indian languages · PDF
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-400" />
            </button>
          </div>
        </div>

        {/* Right: Data Integrity & ISRO / Bhuvan Readiness Architecture */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#0D1626] p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Data Integrity &amp; ISRO / EO Architecture
              </h2>
              <Database className="h-4 w-4 text-cyan-400 shrink-0" />
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              DISHA enforces strict provenance separation and does not claim live ISRO satellite tasking unless an authorised institutional endpoint is configured.
            </p>

            {/* Provenance Taxonomy */}
            <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-800 bg-[#070D18] p-3.5 text-xs">
              <div>
                <div className="font-semibold text-emerald-400">Observed</div>
                <div className="mt-0.5 text-slate-400">Direct user uploads &amp; verified field coordinates</div>
              </div>
              <div>
                <div className="font-semibold text-cyan-400">AI-Interpreted</div>
                <div className="mt-0.5 text-slate-400">Live Gemini Vision &amp; multi-agent outputs</div>
              </div>
              <div>
                <div className="font-semibold text-sky-400">Estimated</div>
                <div className="mt-0.5 text-slate-400">Derived population &amp; service-impact bounds</div>
              </div>
              <div>
                <div className="font-semibold text-amber-400">Simulated Demo</div>
                <div className="mt-0.5 text-slate-400">Synthetic competition scenario baselines</div>
              </div>
            </div>

            {/* Earth Observation Adapter Contracts */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <Layers className="h-3.5 w-3.5 text-cyan-400" />
                Permitted Earth Observation Integration Adapters
              </div>
              <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#091120]">
                {ISRO_INTEGRATION_PROVIDERS.map((provider) => (
                  <div key={provider.name} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">{provider.name}</span>
                      <span className="font-mono text-[11px] text-slate-400">{provider.status}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{provider.purpose}</p>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {provider.dataClass} · Auth: {provider.authMethod}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Compass className="h-3.5 w-3.5 text-cyan-400" />
              <span>Resilience planning across 8 core sectors</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('resilience')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Future Resilience
            </button>
          </div>
        </div>
      </section>

      {/* Integrated Affected Areas Identification Summary */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Affected Areas Identification
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Verified &amp; AI-estimated localities mapped via coordinates and reverse geocoding. Click any area to locate it on the GIS map.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('affected-areas')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#091120] px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:border-cyan-500/60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Full Affected Areas Panel
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Location Name</th>
                <th className="py-2.5 pr-4 font-medium">District &amp; State</th>
                <th className="py-2.5 pr-4 font-medium">Disaster &amp; Damage</th>
                <th className="py-2.5 pr-4 font-medium">Coordinates</th>
                <th className="py-2.5 pr-4 font-medium">Verification</th>
                <th className="py-2.5 text-right font-medium">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {affectedAreas.slice(0, 5).map((area) => {
                const hasCoords = area.latitude !== null && area.longitude !== null;
                return (
                  <tr key={area.id} className="hover:bg-slate-900/50">
                    <td className="py-3 pr-4 font-medium text-slate-100">
                      <div>{area.locationName}</div>
                      <div className="text-[11px] font-normal text-slate-400">
                        {area.villageOrLocality} · {area.severity}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">
                      {area.district}, {area.state}
                    </td>
                    <td className="py-3 pr-4 text-slate-300">
                      <div>{area.disasterType}</div>
                      <div className="text-[11px] text-slate-400">{area.damageCategory}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-cyan-300 tabular-nums whitespace-nowrap">
                      {hasCoords
                        ? `${area.latitude!.toFixed(4)}, ${area.longitude!.toFixed(4)}`
                        : 'Unverified'}
                    </td>
                    <td className="py-3 pr-4 text-slate-300">
                      <div
                        className={
                          area.damageVerification === 'Independently Verified Damage'
                            ? 'text-emerald-400'
                            : area.damageVerification === 'AI-Estimated Damage'
                            ? 'text-cyan-300'
                            : 'text-amber-400'
                        }
                      >
                        {area.damageVerification}
                      </div>
                      <div className="text-[11px] text-slate-500">{area.lastUpdated}</div>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={!hasCoords}
                        onClick={() => onViewAreaOnMap(area)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#070D18] px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/60 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                      >
                        <MapPin className="h-3 w-3" />
                        Locate
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
