import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  FileText,
  Loader2,
  MapPin,
  Network,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AffectedAreaRecord,
  AgentCommunicationMessage,
  DisasterScenario,
  IdentifiedLocationPoint,
  ImageryAnalysisResult,
  MapMarkerFeature,
  MultiAgentId,
  MultiAgentSystemState,
  OrchestratedAgentResult,
  UnifiedDisasterReport,
} from '../types/disha';
import { safeFetchJson } from '../utils/safeFetchJson';
import { getDamageBadgeClasses, UnifiedReportCard } from './UnifiedReportCard';

interface AgentWorkflowProps {
  scenario: DisasterScenario;
  latestAnalysis: ImageryAnalysisResult;
  customMarkers: MapMarkerFeature[];
  affectedAreas: AffectedAreaRecord[];
  orchestration: MultiAgentSystemState;
  onOrchestrationChange: (next: MultiAgentSystemState) => void;
  onSaveOrchestration: (next: MultiAgentSystemState) => Promise<void>;
  onLocatePlaceOnMap: (loc: IdentifiedLocationPoint) => void;
  onHandoffToPetition: (agentSummary: string) => void;
}

const AGENT_SEQUENCE: MultiAgentId[] = [
  'satellite-analysis',
  'damage-assessment',
  'location-intelligence',
  'disaster-response',
  'orchestrator',
];

export function AgentWorkflow({
  scenario,
  latestAnalysis,
  customMarkers,
  affectedAreas,
  orchestration,
  onOrchestrationChange,
  onSaveOrchestration,
  onLocatePlaceOnMap,
  onHandoffToPetition,
}: AgentWorkflowProps) {
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);

  const { agents, communicationLog, unifiedReport } = orchestration;
  const completedCount = agents.filter((a) => a.status === 'completed').length;
  const progressPct = Math.round((completedCount / agents.length) * 100);
  const hasFailedAgent = agents.some((a) => a.status === 'error');

  const buildOrchestratorContext = (
    currentAgents: OrchestratedAgentResult[]
  ) => {
    const priorAgentOutputs: Partial<Record<MultiAgentId, OrchestratedAgentResult>> = {};
    for (const a of currentAgents) {
      if (a.status === 'completed') {
        priorAgentOutputs[a.agentId] = a;
      }
    }

    const catalogFromMarkers = [...scenario.mapMarkers, ...customMarkers].map((m) => ({
      name: m.name,
      lat: m.lat,
      lng: m.lng,
      category: m.disasterCategory,
      severity: m.severity,
      detectedDamage: m.detectedDamage,
      recommendedResponse: m.recommendedResponse,
      provenance: m.provenance,
    }));

    const catalogFromAreas = affectedAreas
      .filter((a) => a.latitude !== null && a.longitude !== null)
      .map((a) => ({
        name: a.locationName,
        lat: a.latitude!,
        lng: a.longitude!,
        category: a.damageCategory,
        severity: a.severity,
        detectedDamage: a.evidenceNotes,
        recommendedResponse: `Verify ${a.villageOrLocality} (${a.district})`,
        provenance:
          a.damageVerification === 'Independently Verified Damage'
            ? ('Observed' as const)
            : a.damageVerification === 'AI-Estimated Damage'
            ? ('AI-Interpreted' as const)
            : ('Simulated Demo' as const),
      }));

    const seenNames = new Set<string>();
    const knownPlacesCatalog = [...catalogFromMarkers, ...catalogFromAreas].filter((item) => {
      const key = item.name.toLowerCase();
      if (seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    });

    return {
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      regionLabel: scenario.regionLabel,
      state: scenario.state,
      district: scenario.district,
      disasterType: scenario.disasterType,
      imagerySourceName: latestAnalysis.sourceName,
      sensorMode: latestAnalysis.sensorMode,
      imageryIsSimulated: latestAnalysis.isDemonstration,
      imagerySummary: latestAnalysis.summary,
      detectionsSummary: latestAnalysis.detections
        .map((d) => `${d.label} [${d.category}, ${d.severity}]`)
        .join('; '),
      mapMarkersSummary: knownPlacesCatalog
        .map((m) => `${m.name} (${m.category}, ${m.severity})`)
        .join('; '),
      blockedRoadsSummary: scenario.mapBlockedRoads
        .map((r) => `${r.name}: ${r.detectedDamage}`)
        .join('; '),
      knownPlacesCatalog: knownPlacesCatalog.slice(0, 14),
      priorAgentOutputs,
    };
  };

  const executeOrchestratedStep = async (
    agentId: MultiAgentId,
    workingState: MultiAgentSystemState
  ): Promise<MultiAgentSystemState> => {
    const runningAgents = workingState.agents.map((a) =>
      a.agentId === agentId ? { ...a, status: 'running' as const, errorMessage: undefined } : a
    );
    const runningState: MultiAgentSystemState = {
      ...workingState,
      agents: runningAgents,
    };
    onOrchestrationChange(runningState);

    try {
      const response = await safeFetchJson<{
        agentResult: OrchestratedAgentResult;
        messages: AgentCommunicationMessage[];
        unifiedReport?: UnifiedDisasterReport;
      }>('/api/agents/orchestrate-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId,
          context: buildOrchestratorContext(runningAgents),
          stepIndex: runningState.communicationLog.length + 1,
        }),
      });

      const nextAgents = runningAgents.map((a) =>
        a.agentId === agentId ? response.agentResult : a
      );
      const nextState: MultiAgentSystemState = {
        agents: nextAgents,
        communicationLog: [...runningState.communicationLog, ...(response.messages ?? [])],
        unifiedReport: response.unifiedReport ?? runningState.unifiedReport,
      };
      onOrchestrationChange(nextState);
      return nextState;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Agent step failed.';
      const errAgents = runningAgents.map((a) =>
        a.agentId === agentId ? { ...a, status: 'error' as const, errorMessage: msg } : a
      );
      const errorMsgEntry: AgentCommunicationMessage = {
        id: `err-msg-${Date.now()}`,
        step: runningState.communicationLog.length + 1,
        fromAgent: agentId,
        toAgent: 'Orchestrator Agent',
        messageType: 'error',
        summary: msg,
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      const errorState: MultiAgentSystemState = {
        ...runningState,
        agents: errAgents,
        communicationLog: [...runningState.communicationLog, errorMsgEntry],
      };
      onOrchestrationChange(errorState);
      throw new Error(msg);
    }
  };

  const handleRunFullOrchestration = async (resumeOnly = false) => {
    setIsPipelineRunning(true);
    setPipelineError(null);

    let workingState: MultiAgentSystemState = resumeOnly
      ? { ...orchestration }
      : {
          agents: orchestration.agents.map((a) => ({
            ...a,
            status: 'idle',
            errorMessage: undefined,
          })),
          communicationLog: [],
          unifiedReport: null,
        };

    onOrchestrationChange(workingState);

    try {
      for (const agentId of AGENT_SEQUENCE) {
        if (
          resumeOnly &&
          workingState.agents.find((a) => a.agentId === agentId)?.status === 'completed'
        ) {
          continue;
        }
        workingState = await executeOrchestratedStep(agentId, workingState);
      }
      await onSaveOrchestration(workingState);
    } catch (err) {
      setPipelineError(
        err instanceof Error
          ? err.message
          : 'Orchestrator halted due to an API or quota error. Completed stages are preserved.'
      );
    } finally {
      setIsPipelineRunning(false);
    }
  };

  const handleRunSingleViaOrchestrator = async (agentId: MultiAgentId) => {
    setPipelineError(null);
    setIsPipelineRunning(true);
    try {
      const nextState = await executeOrchestratedStep(agentId, orchestration);
      await onSaveOrchestration(nextState);
    } catch (err) {
      setPipelineError(err instanceof Error ? err.message : 'Agent execution failed.');
    } finally {
      setIsPipelineRunning(false);
    }
  };

  const handleResetBaseline = () => {
    setPipelineError(null);
    onOrchestrationChange(scenario.baselineOrchestration);
  };

  return (
    <div className="space-y-6">
      {/* Orchestrator Control Header */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-400">
              <Network className="h-3.5 w-3.5" />
              <span>Orchestrator-Coordinated Multi-Agent Architecture</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-amber-400">
                {latestAnalysis.isDemonstration
                  ? 'Simulated Demo Imagery Input'
                  : 'User Upload Input (AI-Interpreted)'}
              </span>
            </div>
            <h1 className="mt-1 font-display text-xl font-semibold text-slate-50">
              Multi-Agent AI Disaster Intelligence System
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              All four specialist agents communicate strictly through the Orchestrator Agent to assess satellite imagery, classify damage (Low / Medium / High), map affected place names, and synthesize emergency guidance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleResetBaseline}
              disabled={isPipelineRunning}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#091120] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Demo Outputs
            </button>

            {hasFailedAgent && (
              <button
                type="button"
                onClick={() => void handleRunFullOrchestration(true)}
                disabled={isPipelineRunning}
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/60 bg-orange-500/15 px-3.5 py-2 text-xs font-semibold text-orange-300 hover:bg-orange-500/25 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                Resume From Failed Stage
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleRunFullOrchestration(false)}
              disabled={isPipelineRunning}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPipelineRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {isPipelineRunning
                ? 'Orchestrating Agents...'
                : 'Run Multi-Agent Orchestrator'}
            </button>
          </div>
        </div>

        {/* Orchestrator Hub Topology Strip */}
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-4 sm:grid-cols-5">
          {agents.map((a) => (
            <div
              key={a.agentId}
              className={`rounded-lg border p-2.5 text-xs ${
                a.status === 'completed'
                  ? 'border-emerald-500/35 bg-emerald-950/15'
                  : a.status === 'running'
                  ? 'border-cyan-500/50 bg-cyan-950/20'
                  : a.status === 'error'
                  ? 'border-orange-500/50 bg-orange-950/20'
                  : 'border-slate-800 bg-[#070D18]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[10px] text-slate-400">
                  0{a.agentNumber}
                </span>
                {a.status === 'completed' && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                )}
                {a.status === 'running' && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400 shrink-0" />
                )}
                {a.status === 'error' && (
                  <AlertTriangle className="h-3.5 w-3.5 text-orange-400 shrink-0" />
                )}
                {a.status === 'idle' && (
                  <CircleDashed className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                )}
              </div>
              <div className="mt-1 truncate font-medium text-slate-100">{a.title}</div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {a.agentId === 'orchestrator'
                  ? 'Central Hub'
                  : 'Via Orchestrator'}
              </div>
            </div>
          ))}
        </div>

        {/* Progress Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Active Context: <span className="text-slate-200">{scenario.shortTitle}</span> ·{' '}
              <span className="text-cyan-300">{latestAnalysis.sourceName}</span>
            </span>
            <span className="font-mono text-slate-200 tabular-nums">
              {completedCount}/5 Agents Completed ({progressPct}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-cyan-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {pipelineError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-orange-500/40 bg-orange-950/30 p-3 text-xs text-orange-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 text-orange-400 shrink-0" />
            <div>
              <div className="font-semibold">Orchestrator Error Handling</div>
              <div className="mt-0.5">{pipelineError}</div>
            </div>
          </div>
        )}
      </section>

      {/* Orchestrator Inter-Agent Communication Log */}
      {communicationLog.length > 0 && (
        <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Orchestrator Inter-Agent Communication Bus
            </h2>
            <span className="font-mono text-[11px] text-slate-400">
              {communicationLog.length} handoff messages
            </span>
          </div>
          <div className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1">
            {communicationLog.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-1 rounded-lg border px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between ${
                  msg.messageType === 'error'
                    ? 'border-orange-500/40 bg-orange-950/25 text-orange-200'
                    : 'border-slate-800 bg-[#070D18] text-slate-300'
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="font-mono text-[10px] text-slate-500">#{msg.step}</span>
                  <span className="font-semibold text-cyan-300">{msg.fromAgent}</span>
                  <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
                  <span className="font-semibold text-slate-100">{msg.toAgent}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-slate-300">{msg.summary}</span>
                </div>
                <span className="font-mono text-[10px] text-slate-500 shrink-0">
                  {msg.timestamp}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5 Agent Status & Output Cards */}
      <section className="space-y-4">
        {agents.map((agent) => {
          const isRunning = agent.status === 'running';
          const isCompleted = agent.status === 'completed';
          const isError = agent.status === 'error';

          return (
            <article
              key={agent.agentId}
              className={`rounded-xl border bg-[#0D1626] p-5 ${
                agent.agentId === 'orchestrator'
                  ? 'border-cyan-500/35'
                  : 'border-slate-800/90'
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-cyan-400">
                      AGENT 0{agent.agentNumber}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span
                      className={
                        isCompleted
                          ? 'font-medium text-emerald-400'
                          : isRunning
                          ? 'font-medium text-cyan-300'
                          : isError
                          ? 'font-medium text-orange-400'
                          : 'text-slate-400'
                      }
                    >
                      {agent.status === 'completed'
                        ? 'Completed'
                        : agent.status === 'running'
                        ? 'Running via Orchestrator'
                        : agent.status === 'error'
                        ? 'Error'
                        : 'Idle'}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span
                      className={
                        agent.isSimulated ? 'text-amber-400' : 'text-cyan-300'
                      }
                    >
                      {agent.isSimulated ? 'Simulated Demo' : agent.provenance}
                    </span>
                    {agent.damageLevel && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${getDamageBadgeClasses(
                            agent.damageLevel
                          )}`}
                        >
                          {agent.damageLevel} Damage
                        </span>
                      </>
                    )}
                    {agent.updatedAt && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {agent.updatedAt}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-50">
                    {agent.title}
                  </h2>
                  <p className="text-xs text-slate-400">{agent.roleDescription}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isCompleted && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  {isRunning && <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />}
                  {agent.status === 'idle' && <CircleDashed className="h-4 w-4 text-slate-500" />}
                  <button
                    type="button"
                    disabled={isPipelineRunning || isRunning}
                    onClick={() => void handleRunSingleViaOrchestrator(agent.agentId)}
                    className="rounded-lg border border-slate-700 bg-[#091120] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isError ? 'Retry via Orchestrator' : 'Run via Orchestrator'}
                  </button>
                </div>
              </div>

              {agent.errorMessage ? (
                <div className="mt-4 rounded-lg border border-orange-500/30 bg-orange-950/20 p-3 text-xs text-orange-200">
                  {agent.errorMessage}
                </div>
              ) : (
                <div className="mt-4 space-y-4 border-t border-slate-800/80 pt-4">
                  <div className="grid gap-4 lg:grid-cols-12">
                    <div className="space-y-3 lg:col-span-8">
                      <p className="text-sm leading-relaxed text-slate-200">{agent.summary}</p>
                      {agent.keyFindings.length > 0 && (
                        <ul className="space-y-1.5 text-xs text-slate-300">
                          {agent.keyFindings.map((finding, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                              <span>{finding}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="space-y-2 rounded-lg border border-slate-800 bg-[#070D18] p-3.5 lg:col-span-4">
                      <div className="text-xs font-medium text-slate-400">Structured Output</div>
                      <dl className="space-y-2 text-xs">
                        {Object.entries(agent.structuredNotes).map(([k, v]) => (
                          <div key={k} className="flex items-baseline justify-between gap-2">
                            <dt className="text-slate-400">{k}</dt>
                            <dd className="text-right font-medium text-slate-100">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>

                  {/* Specialized Damage Breakdown */}
                  {agent.infrastructureBreakdown && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                      <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3">
                        <div className="font-semibold text-orange-300">Damaged Buildings</div>
                        <p className="mt-1 text-slate-300">
                          {agent.infrastructureBreakdown.damagedBuildings}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3">
                        <div className="font-semibold text-cyan-300">Flooded Roads</div>
                        <p className="mt-1 text-slate-300">
                          {agent.infrastructureBreakdown.floodedRoads}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3">
                        <div className="font-semibold text-amber-300">Affected Infrastructure</div>
                        <p className="mt-1 text-slate-300">
                          {agent.infrastructureBreakdown.affectedInfrastructure}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Specialized Location Intelligence Places */}
                  {agent.identifiedLocations && agent.identifiedLocations.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-slate-300">
                        Geo-Referenced Places Synced to Map
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {agent.identifiedLocations.map((loc) => (
                          <div
                            key={loc.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#070D18] p-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-semibold text-slate-100">
                                  {loc.name}
                                </span>
                                <span
                                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getDamageBadgeClasses(
                                    loc.damageLevel
                                  )}`}
                                >
                                  {loc.damageLevel}
                                </span>
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] text-cyan-300 tabular-nums">
                                {loc.latitude !== null && loc.longitude !== null
                                  ? `${loc.latitude.toFixed(4)}° N, ${loc.longitude.toFixed(4)}° E`
                                  : 'Unverified Coordinates'}{' '}
                                · {loc.district}, {loc.state}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={loc.latitude === null || loc.longitude === null}
                              onClick={() => onLocatePlaceOnMap(loc)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#091120] px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/60 disabled:opacity-40 shrink-0 cursor-pointer"
                            >
                              <MapPin className="h-3 w-3" />
                              Map
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Specialized Disaster Response & Preparedness Lists */}
                  {(agent.responseGuidance?.length || agent.preparednessSteps?.length) && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                      {agent.responseGuidance && agent.responseGuidance.length > 0 && (
                        <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3.5">
                          <div className="font-semibold text-cyan-300">Response Guidance</div>
                          <ul className="mt-2 space-y-1.5 text-slate-300">
                            {agent.responseGuidance.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {agent.preparednessSteps && agent.preparednessSteps.length > 0 && (
                        <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3.5">
                          <div className="font-semibold text-emerald-300">
                            Preparedness &amp; Citizen Safety
                          </div>
                          <ul className="mt-2 space-y-1.5 text-slate-300">
                            {agent.preparednessSteps.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* Unified Disaster Intelligence Report */}
      {unifiedReport && (
        <UnifiedReportCard
          report={unifiedReport}
          onLocatePlace={onLocatePlaceOnMap}
        />
      )}

      {/* Handoff Footer to Petition Generator */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-800/90 bg-[#0D1626] p-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-50">
            Proceed to Formal Government Petition
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Transfer Orchestrator &amp; specialist agent evidence directly into the multilingual petition drafting &amp; approval workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onHandoffToPetition(
              unifiedReport
                ? `${unifiedReport.reportTitle} (Overall Damage: ${unifiedReport.overallDamageLevel}): ${unifiedReport.executiveSummary}`
                : agents
                    .filter((a) => a.status === 'completed')
                    .map((a) => `${a.title}: ${a.summary}`)
                    .join('\n')
            )
          }
          className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-orange-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" />
          Open Petition Generator with Findings
        </button>
      </section>
    </div>
  );
}
