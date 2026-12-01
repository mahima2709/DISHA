import {
  Activity,
  ArrowLeft,
  Bot,
  FileText,
  LayoutDashboard,
  Map as MapIcon,
  MapPinned,
  Menu,
  Satellite,
  ShieldCheck,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { AffectedAreasPanel } from './components/AffectedAreasPanel';
import { AgentWorkflow } from './components/AgentWorkflow';
import { CommandOverview } from './components/CommandOverview';
import { DisasterChatbot } from './components/DisasterChatbot';
import { GisSituationMap } from './components/GisSituationMap';
import { ImageryAnalysis } from './components/ImageryAnalysis';
import { AffectedAreasPage } from './components/pages/AffectedAreasPage';
import { AssistantPage } from './components/pages/AssistantPage';
import { DisasterMonitoringPage } from './components/pages/DisasterMonitoringPage';
import { EmergencyResourcesPage } from './components/pages/EmergencyResourcesPage';
import { HomePage } from './components/pages/HomePage';
import { SatelliteAnalysisPage } from './components/pages/SatelliteAnalysisPage';
import { PetitionGenerator } from './components/PetitionGenerator';
import { PublicFooter } from './components/PublicFooter';
import { PublicNavbar, ROUTE_PATHS } from './components/PublicNavbar';
import { ResilienceIntelligence } from './components/ResilienceIntelligence';
import { BASELINE_AFFECTED_AREAS, DISASTER_SCENARIOS } from './data/scenarios';
import type {
  AffectedAreaRecord,
  ApprovedPetitionRecord,
  IdentifiedLocationPoint,
  ImageryAnalysisResult,
  MapMarkerFeature,
  MultiAgentSystemState,
  NavSection,
  ResilienceRecommendation,
  ScenarioId,
  SiteRoute,
} from './types/disha';
import { safeFetchJson } from './utils/safeFetchJson';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Command Overview', icon: LayoutDashboard },
  { id: 'imagery', label: 'Imagery Analysis', icon: Satellite },
  { id: 'affected-areas', label: 'Affected Areas', icon: MapPinned },
  { id: 'map', label: 'GIS Situation Map', icon: MapIcon },
  { id: 'agents', label: 'Five-Agent Pipeline', icon: Bot },
  { id: 'petition', label: 'Petition Generator', icon: FileText },
  { id: 'resilience', label: 'Future Resilience', icon: ShieldCheck },
];

const ROUTE_TITLES: Record<SiteRoute, string> = {
  home: 'DISHA — Disaster Intelligence, Surveillance & Humanitarian Action',
  monitoring: 'Disaster Monitoring — DISHA',
  satellite: 'Satellite & Drone Analysis — DISHA',
  'affected-areas': 'Affected Areas Intelligence — DISHA',
  assistant: 'AI Disaster Safety Assistant — DISHA',
  resources: 'Emergency Resources & Preparedness — DISHA',
  dashboard: 'Command Dashboard — DISHA',
};

function parseRouteFromPathname(pathname: string): SiteRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  switch (normalized) {
    case '/monitoring':
      return 'monitoring';
    case '/satellite':
      return 'satellite';
    case '/affected-areas':
      return 'affected-areas';
    case '/assistant':
      return 'assistant';
    case '/resources':
      return 'resources';
    case '/dashboard':
      return 'dashboard';
    default:
      return normalized.startsWith('/dashboard/') ? 'dashboard' : 'home';
  }
}

export default function App() {
  const [activeRoute, setActiveRoute] = useState<SiteRoute>(() =>
    typeof window !== 'undefined' ? parseRouteFromPathname(window.location.pathname) : 'home'
  );
  const [activeScenarioId, setActiveScenarioId] = useState<ScenarioId>('urban-flood');
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scenario = DISASTER_SCENARIOS[activeScenarioId];

  const [analysisByScenario, setAnalysisByScenario] = useState<
    Record<ScenarioId, ImageryAnalysisResult>
  >({
    'urban-flood': DISASTER_SCENARIOS['urban-flood'].imagery.baselineAnalysis,
    'cyclone-damage': DISASTER_SCENARIOS['cyclone-damage'].imagery.baselineAnalysis,
  });

  const [orchestrationByScenario, setOrchestrationByScenario] = useState<
    Record<ScenarioId, MultiAgentSystemState>
  >({
    'urban-flood': DISASTER_SCENARIOS['urban-flood'].baselineOrchestration,
    'cyclone-damage': DISASTER_SCENARIOS['cyclone-damage'].baselineOrchestration,
  });

  const [resilienceByScenario, setResilienceByScenario] = useState<
    Record<ScenarioId, ResilienceRecommendation[]>
  >({
    'urban-flood': DISASTER_SCENARIOS['urban-flood'].baselineResilience,
    'cyclone-damage': DISASTER_SCENARIOS['cyclone-damage'].baselineResilience,
  });

  const [customMarkers, setCustomMarkers] = useState<MapMarkerFeature[]>([]);
  const [approvedPetitions, setApprovedPetitions] = useState<ApprovedPetitionRecord[]>([]);
  const [storedAffectedAreas, setStoredAffectedAreas] = useState<AffectedAreaRecord[]>([]);
  const [focusedArea, setFocusedArea] = useState<AffectedAreaRecord | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [prefilledPetitionEvidence, setPrefilledPetitionEvidence] = useState<string | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setActiveRoute(parseRouteFromPathname(window.location.pathname));
      setMobileMenuOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[activeRoute];
  }, [activeRoute]);

  useEffect(() => {
    safeFetchJson<{ geminiConfigured?: boolean }>('/api/health')
      .then((data) => {
        setGeminiConfigured(Boolean(data.geminiConfigured));
      })
      .catch(() => setGeminiConfigured(null));

    safeFetchJson<{
      approvedPetitions?: ApprovedPetitionRecord[];
      customMapMarkers?: MapMarkerFeature[];
      affectedAreas?: AffectedAreaRecord[];
      orchestrations?: Record<string, MultiAgentSystemState>;
    }>('/api/store')
      .then((data) => {
        if (Array.isArray(data.approvedPetitions)) {
          setApprovedPetitions(data.approvedPetitions);
        }
        if (Array.isArray(data.customMapMarkers)) {
          setCustomMarkers(data.customMapMarkers);
        }
        if (Array.isArray(data.affectedAreas)) {
          setStoredAffectedAreas(data.affectedAreas);
        }
        if (data.orchestrations) {
          setOrchestrationByScenario((prev) => ({
            'urban-flood': data.orchestrations?.['urban-flood'] || prev['urban-flood'],
            'cyclone-damage': data.orchestrations?.['cyclone-damage'] || prev['cyclone-damage'],
          }));
        }
      })
      .catch(() => {
        // Store defaults gracefully to empty arrays
      });
  }, []);

  const currentAnalysis = analysisByScenario[activeScenarioId];
  const currentOrchestration = orchestrationByScenario[activeScenarioId];
  const currentResilience = resilienceByScenario[activeScenarioId];
  const locationAgentLocations =
    currentOrchestration.agents.find((a) => a.agentId === 'location-intelligence')
      ?.identifiedLocations ??
    currentOrchestration.unifiedReport?.identifiedLocations ??
    [];
  const combinedAffectedAreas: AffectedAreaRecord[] = [
    ...storedAffectedAreas,
    ...BASELINE_AFFECTED_AREAS[activeScenarioId].filter(
      (b) => !storedAffectedAreas.some((s) => s.id === b.id)
    ),
  ];

  const navigateRoute = (route: SiteRoute) => {
    const targetPath = ROUTE_PATHS[route];
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setActiveRoute(route);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openDashboardSection = (section: NavSection) => {
    setActiveSection(section);
    navigateRoute('dashboard');
  };

  const handleSelectScenario = (id: ScenarioId) => {
    setActiveScenarioId(id);
    setPrefilledPetitionEvidence(null);
    setFocusedArea(null);
  };

  const handleAddAffectedArea = async (area: AffectedAreaRecord) => {
    try {
      const saved = await safeFetchJson<AffectedAreaRecord>('/api/affected-areas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(area),
      });
      setStoredAffectedAreas((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
      return;
    } catch {
      // Fallback to local state
    }
    setStoredAffectedAreas((prev) => [area, ...prev.filter((a) => a.id !== area.id)]);
  };

  const handleUpdateAffectedArea = async (
    id: string,
    patch: Partial<AffectedAreaRecord>
  ) => {
    const existingBaseline = BASELINE_AFFECTED_AREAS[activeScenarioId].find((a) => a.id === id);
    const target = storedAffectedAreas.find((a) => a.id === id) || existingBaseline;
    if (!target) return;

    const updatedRecord: AffectedAreaRecord = {
      ...target,
      ...patch,
      lastUpdated: new Date().toLocaleString('en-IN'),
    };

    try {
      if (storedAffectedAreas.some((a) => a.id === id)) {
        const saved = await safeFetchJson<AffectedAreaRecord>(
          `/api/affected-areas/${encodeURIComponent(id)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch),
          }
        );
        setStoredAffectedAreas((prev) => prev.map((a) => (a.id === id ? saved : a)));
        return;
      } else {
        await handleAddAffectedArea(updatedRecord);
        return;
      }
    } catch {
      // Fallback below
    }
    setStoredAffectedAreas((prev) => [updatedRecord, ...prev.filter((a) => a.id !== id)]);
  };

  const handleSyncVerifiedDatasets = async (): Promise<{
    syncedCount: number;
    warnings: string[];
  }> => {
    try {
      const data = await safeFetchJson<{
        syncedCount?: number;
        areas?: AffectedAreaRecord[];
        warnings?: string[];
      }>('/api/verified-datasets/sync');
      if (Array.isArray(data.areas) && data.areas.length > 0) {
        setStoredAffectedAreas((prev) => {
          const newIds = new Set(data.areas!.map((a) => a.id));
          return [...data.areas!, ...prev.filter((a) => !newIds.has(a.id))];
        });
      }
      return {
        syncedCount: data.syncedCount ?? 0,
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
      };
    } catch {
      return { syncedCount: 0, warnings: ['Unable to contact verified datasets endpoint.'] };
    }
  };

  const handleViewAreaOnMap = (area: AffectedAreaRecord) => {
    setFocusedArea(area);
    setFocusNonce((n) => n + 1);
    if (activeRoute === 'dashboard') {
      setActiveSection('map');
      setMobileMenuOpen(false);
    } else {
      navigateRoute('monitoring');
    }
  };

  const handleLocateOrchestratedPlace = (loc: IdentifiedLocationPoint) => {
    if (loc.latitude === null || loc.longitude === null) return;
    handleViewAreaOnMap({
      id: loc.id,
      locationName: loc.name,
      villageOrLocality: loc.region,
      townOrCity: loc.district,
      district: loc.district,
      state: loc.state,
      disasterType: scenario.disasterType,
      damageCategory: `${loc.damageCategory} (${loc.damageLevel} Damage)`,
      severity:
        loc.damageLevel === 'High'
          ? 'Critical'
          : loc.damageLevel === 'Medium'
          ? 'Moderate'
          : 'Low',
      latitude: loc.latitude,
      longitude: loc.longitude,
      lastUpdated: new Date().toLocaleString('en-IN'),
      damageVerification:
        loc.provenance === 'Simulated Demo' ? 'Synthetic Demo' : 'AI-Estimated Damage',
      locationVerification:
        loc.provenance === 'Simulated Demo' ? 'Synthetic Demo' : 'Verified Dataset',
      sourceBasis: 'Location Intelligence Agent (via Orchestrator)',
      evidenceNotes: loc.recommendedResponse,
      scenarioId: activeScenarioId,
    });
  };

  const handleSaveOrchestration = async (next: MultiAgentSystemState) => {
    try {
      await safeFetchJson('/api/agents/orchestrate-save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: activeScenarioId, state: next }),
      });
    } catch {
      // Keep client state even if store write is skipped
    }
  };

  const handlePinAnalysisToMap = async (analysisResult: ImageryAnalysisResult) => {
    const newMarker: MapMarkerFeature = {
      id: `vision-pin-${Date.now()}`,
      name: `${analysisResult.sourceName} (${analysisResult.detections.length} detections)`,
      category: 'affected-location',
      lat: Number((scenario.center[0] + 0.0045).toFixed(5)),
      lng: Number((scenario.center[1] - 0.0045).toFixed(5)),
      disasterCategory: `${analysisResult.sensorMode} Vision Detection`,
      severity: analysisResult.overallSeverity,
      detectedDamage: analysisResult.affectedInfrastructureSummary,
      recommendedResponse: analysisResult.recommendedImmediateAction,
      provenance: analysisResult.provenance,
    };

    try {
      const saved = await safeFetchJson<MapMarkerFeature>('/api/map/markers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMarker),
      });
      setCustomMarkers((prev) => [saved, ...prev]);
      return;
    } catch {
      // Fallback to local state if offline
    }
    setCustomMarkers((prev) => [newMarker, ...prev]);
  };

  const handleAddCustomMarker = async (marker: MapMarkerFeature) => {
    try {
      const saved = await safeFetchJson<MapMarkerFeature>('/api/map/markers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(marker),
      });
      setCustomMarkers((prev) => [saved, ...prev]);
    } catch {
      setCustomMarkers((prev) => [marker, ...prev]);
    }
  };

  const navigateToDashboardTab = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const activeNavTitle = NAV_ITEMS.find((n) => n.id === activeSection)?.label || 'Command Overview';

  // Dedicated Disaster Intelligence Command Dashboard (/dashboard)
  if (activeRoute === 'dashboard') {
    return (
      <div className="min-h-screen bg-[#070D18] text-slate-100 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-[252px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-800/90 bg-[#091120]">
          <div className="flex h-16 items-center gap-3 border-b border-slate-800/90 px-5">
            <a
              href={ROUTE_PATHS.home}
              onClick={(e) => {
                e.preventDefault();
                navigateRoute('home');
              }}
              className="flex items-center gap-3 min-w-0"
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
              <div className="min-w-0">
                <div className="font-display text-base font-bold tracking-tight text-slate-50">
                  DISHA
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  Command Dashboard
                </div>
              </div>
            </a>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Primary Workspace Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToDashboardTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-800/90 p-4 space-y-3 text-xs">
            <div>
              <div className="text-[11px] font-medium text-slate-400">Active Scenario</div>
              <div className="mt-1 font-medium text-slate-200">{scenario.shortTitle}</div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                <Activity className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                <span>{scenario.district}, {scenario.state}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigateRoute('home')}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-[#070D18] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Public Website</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/70"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 flex w-64 flex-col bg-[#091120] border-r border-slate-800">
              <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
                <span className="font-display text-base font-bold text-slate-50">DISHA</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-md p-1.5 text-slate-400 hover:text-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 p-3">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToDashboardTab(item.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-medium ${
                        active
                          ? 'bg-cyan-500/15 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="border-t border-slate-800 p-3">
                <button
                  type="button"
                  onClick={() => navigateRoute('home')}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-[#070D18] px-3 py-2 text-xs font-medium text-slate-300"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Public Website</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Shell */}
        <div className="flex flex-1 flex-col lg:pl-[252px] min-w-0">
          {/* Clean 3-Zone Top Header */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#070D18]/95 px-4 backdrop-blur-sm sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-slate-800 p-2 text-slate-300 hover:text-white lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
                <a
                  href={ROUTE_PATHS.home}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateRoute('home');
                  }}
                  className="font-semibold text-slate-100 hover:text-cyan-300 whitespace-nowrap"
                >
                  DISHA
                </a>
                <span aria-hidden="true">/</span>
                <span className="text-cyan-300 truncate">{activeNavTitle}</span>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-4 text-xs text-slate-400 whitespace-nowrap shrink-0">
              <span>Readiness: <strong className="text-emerald-400 font-medium">Operational</strong></span>
              <span aria-hidden="true" className="text-slate-700">|</span>
              <span>Scenario: <strong className="text-slate-200 font-medium">{scenario.shortTitle}</strong></span>
              <span aria-hidden="true" className="text-slate-700">|</span>
              <span>
                AI:{' '}
                <strong className={geminiConfigured === false ? 'text-amber-400 font-medium' : 'text-cyan-300 font-medium'}>
                  {geminiConfigured === false ? 'Key Needed' : 'Gemini Ready'}
                </strong>
              </span>
            </div>

            <div className="shrink-0">
              <button
                type="button"
                onClick={() => navigateToDashboardTab('imagery')}
                className="rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Analyze Imagery
              </button>
            </div>
          </header>

          {/* Active Workspace Content */}
          <main className="flex-1 p-4 sm:p-6">
            <motion.div
              key={`${activeSection}-${activeScenarioId}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto max-w-[1400px]"
            >
              {activeSection === 'overview' && (
                <CommandOverview
                  scenario={scenario}
                  activeScenarioId={activeScenarioId}
                  onSelectScenario={handleSelectScenario}
                  onNavigate={navigateToDashboardTab}
                  latestAnalysis={currentAnalysis}
                  orchestration={currentOrchestration}
                  geminiConfigured={geminiConfigured}
                  approvedPetitionsCount={approvedPetitions.length}
                  customMarkersCount={customMarkers.length}
                  affectedAreas={combinedAffectedAreas}
                  onViewAreaOnMap={handleViewAreaOnMap}
                  onLocateOrchestratedPlace={handleLocateOrchestratedPlace}
                />
              )}

              {activeSection === 'imagery' && (
                <ImageryAnalysis
                  scenario={scenario}
                  analysis={currentAnalysis}
                  onAnalysisUpdate={(next) =>
                    setAnalysisByScenario((prev) => ({ ...prev, [activeScenarioId]: next }))
                  }
                  onPinToMap={handlePinAnalysisToMap}
                  onSendToAgents={() => navigateToDashboardTab('agents')}
                  onIdentifyAffectedArea={handleAddAffectedArea}
                />
              )}

              {activeSection === 'affected-areas' && (
                <AffectedAreasPanel
                  scenario={scenario}
                  latestAnalysis={currentAnalysis}
                  areas={combinedAffectedAreas}
                  onAddArea={handleAddAffectedArea}
                  onUpdateArea={handleUpdateAffectedArea}
                  onSyncVerifiedDatasets={handleSyncVerifiedDatasets}
                  onViewOnMap={handleViewAreaOnMap}
                />
              )}

              {activeSection === 'map' && (
                <GisSituationMap
                  scenario={scenario}
                  customMarkers={customMarkers}
                  orchestratedLocations={locationAgentLocations}
                  onAddCustomMarker={handleAddCustomMarker}
                  focusedArea={focusedArea}
                  focusNonce={focusNonce}
                />
              )}

              {activeSection === 'agents' && (
                <AgentWorkflow
                  scenario={scenario}
                  latestAnalysis={currentAnalysis}
                  customMarkers={customMarkers}
                  affectedAreas={combinedAffectedAreas}
                  orchestration={currentOrchestration}
                  onOrchestrationChange={(next) =>
                    setOrchestrationByScenario((prev) => ({ ...prev, [activeScenarioId]: next }))
                  }
                  onSaveOrchestration={handleSaveOrchestration}
                  onLocatePlaceOnMap={handleLocateOrchestratedPlace}
                  onHandoffToPetition={(summary) => {
                    setPrefilledPetitionEvidence(summary);
                    navigateToDashboardTab('petition');
                  }}
                />
              )}

              {activeSection === 'petition' && (
                <PetitionGenerator
                  scenario={scenario}
                  latestAnalysis={currentAnalysis}
                  prefilledEvidence={prefilledPetitionEvidence}
                  approvedPetitions={approvedPetitions}
                  onPetitionApproved={(record) =>
                    setApprovedPetitions((prev) => [record, ...prev])
                  }
                />
              )}

              {activeSection === 'resilience' && (
                <ResilienceIntelligence
                  scenario={scenario}
                  latestAnalysis={currentAnalysis}
                  recommendations={currentResilience}
                  onRecommendationsChange={(next) =>
                    setResilienceByScenario((prev) => ({ ...prev, [activeScenarioId]: next }))
                  }
                />
              )}
            </motion.div>
          </main>
        </div>
        <DisasterChatbot scenario={scenario} />
      </div>
    );
  }

  // Public Multi-Page Website Experience
  return (
    <div className="min-h-screen flex flex-col bg-[#070D18] text-slate-100">
      <PublicNavbar activeRoute={activeRoute} onNavigate={navigateRoute} />

      <main className="flex-1">
        <motion.div
          key={`${activeRoute}-${activeScenarioId}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeRoute === 'home' && (
            <HomePage
              activeScenarioId={activeScenarioId}
              onSelectScenario={handleSelectScenario}
              onNavigate={navigateRoute}
              onOpenDashboardSection={openDashboardSection}
            />
          )}

          {activeRoute === 'monitoring' && (
            <DisasterMonitoringPage
              scenario={scenario}
              activeScenarioId={activeScenarioId}
              onSelectScenario={handleSelectScenario}
              customMarkers={customMarkers}
              orchestration={currentOrchestration}
              locationAgentLocations={locationAgentLocations}
              onAddCustomMarker={handleAddCustomMarker}
              focusedArea={focusedArea}
              focusNonce={focusNonce}
              onLocatePlaceOnMap={handleLocateOrchestratedPlace}
              onNavigate={navigateRoute}
              onOpenDashboardSection={openDashboardSection}
            />
          )}

          {activeRoute === 'satellite' && (
            <SatelliteAnalysisPage
              scenario={scenario}
              activeScenarioId={activeScenarioId}
              onSelectScenario={handleSelectScenario}
              analysis={currentAnalysis}
              onAnalysisUpdate={(next) =>
                setAnalysisByScenario((prev) => ({ ...prev, [activeScenarioId]: next }))
              }
              onPinToMap={handlePinAnalysisToMap}
              onIdentifyAffectedArea={handleAddAffectedArea}
              onNavigate={navigateRoute}
              onOpenDashboardSection={openDashboardSection}
            />
          )}

          {activeRoute === 'affected-areas' && (
            <AffectedAreasPage
              scenario={scenario}
              activeScenarioId={activeScenarioId}
              onSelectScenario={handleSelectScenario}
              latestAnalysis={currentAnalysis}
              areas={combinedAffectedAreas}
              onAddArea={handleAddAffectedArea}
              onUpdateArea={handleUpdateAffectedArea}
              onSyncVerifiedDatasets={handleSyncVerifiedDatasets}
              onViewOnMap={handleViewAreaOnMap}
              onNavigate={navigateRoute}
            />
          )}

          {activeRoute === 'assistant' && (
            <AssistantPage scenario={scenario} onNavigate={navigateRoute} />
          )}

          {activeRoute === 'resources' && (
            <EmergencyResourcesPage
              onNavigate={navigateRoute}
              onOpenDashboardSection={openDashboardSection}
            />
          )}
        </motion.div>
      </main>

      <PublicFooter onNavigate={navigateRoute} />

      {activeRoute !== 'assistant' && <DisasterChatbot scenario={scenario} />}
    </div>
  );
}
