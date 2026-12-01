import { ThinkingLevel, Type } from '@google/genai';
import type {
  AgentCommunicationMessage,
  DamageClassification,
  MultiAgentId,
  OrchestratedAgentResult,
  UnifiedDisasterReport,
} from '../../src/types/disha.ts';
import { runDamageAssessmentAgent } from './damageAssessmentAgent.ts';
import { runDisasterResponseAgent } from './disasterResponseAgent.ts';
import {
  AGENT_MODEL_NAME,
  formatAgentError,
  getAgentGeminiClient,
  nowTimeLabel,
  withAgentRetry,
} from './geminiClient.ts';
import { runLocationIntelligenceAgent } from './locationIntelligenceAgent.ts';
import { runSatelliteAnalysisAgent } from './satelliteAnalysisAgent.ts';
import type {
  FullOrchestrationResponse,
  OrchestratorInputContext,
  OrchestratorStepResponse,
} from './types.ts';

function createMsg(
  step: number,
  fromAgent: string,
  toAgent: string,
  messageType: AgentCommunicationMessage['messageType'],
  summary: string
): AgentCommunicationMessage {
  return {
    id: `msg-${Date.now()}-${step}-${Math.random().toString(36).slice(2, 6)}`,
    step,
    fromAgent,
    toAgent,
    messageType,
    summary,
    timestamp: nowTimeLabel(),
  };
}

function normalizeDamageClass(val: unknown): DamageClassification {
  if (val === 'Low' || val === 'Medium' || val === 'High') return val;
  return 'Medium';
}

async function synthesizeUnifiedReport(
  ctx: OrchestratorInputContext
): Promise<{ agentResult: OrchestratedAgentResult; unifiedReport: UnifiedDisasterReport }> {
  const ai = getAgentGeminiClient();
  const sat = ctx.priorAgentOutputs['satellite-analysis'];
  const dmg = ctx.priorAgentOutputs['damage-assessment'];
  const loc = ctx.priorAgentOutputs['location-intelligence'];
  const rsp = ctx.priorAgentOutputs['disaster-response'];

  const prompt = [
    'You are Agent 5: Orchestrator Agent in the DISHA Multi-Agent AI Disaster Management System.',
    'Responsibility: Synthesize the collected outputs from Satellite Analysis Agent, Damage Assessment Agent, Location Intelligence Agent, and Disaster Response Agent into a single authoritative Unified Disaster Intelligence Report.',
    `Scenario: ${ctx.scenarioName} (${ctx.disasterType}) — ${ctx.regionLabel}`,
    `1. Satellite Analysis Agent Output: ${sat ? `${sat.summary} | Findings: ${sat.keyFindings.join('; ')}` : 'Not run'}`,
    `2. Damage Assessment Agent Output (Level: ${dmg?.damageLevel ?? 'Medium'}): ${dmg ? `${dmg.summary} | Buildings: ${dmg.infrastructureBreakdown?.damagedBuildings} | Roads: ${dmg.infrastructureBreakdown?.floodedRoads} | Infra: ${dmg.infrastructureBreakdown?.affectedInfrastructure}` : 'Not run'}`,
    `3. Location Intelligence Agent Output: ${loc ? `${loc.summary} | Locations: ${(loc.identifiedLocations ?? []).map((l) => `${l.name} (${l.damageLevel})`).join(', ')}` : 'Not run'}`,
    `4. Disaster Response Agent Output: ${rsp ? `${rsp.summary} | Response: ${(rsp.responseGuidance ?? []).join('; ')}` : 'Not run'}`,
    'Integrity Rules:',
    '- Explicitly note whether source imagery is Simulated Demo or operator-uploaded.',
    '- Never claim live ISRO, Bhuvan, or live UAV feeds are connected.',
    '- Classify overallDamageLevel strictly as "Low", "Medium", or "High".',
  ].join('\n\n');

  const response = await withAgentRetry(() =>
    ai.models.generateContent({
      model: AGENT_MODEL_NAME,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reportTitle: { type: Type.STRING },
            executiveSummary: { type: Type.STRING },
            overallDamageLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
            affectedRegionsSummary: { type: Type.STRING },
            responsePriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
            preparednessGuidance: { type: Type.ARRAY, items: { type: Type.STRING } },
            dataIntegrityNotice: { type: Type.STRING },
            keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'reportTitle',
            'executiveSummary',
            'overallDamageLevel',
            'affectedRegionsSummary',
            'responsePriorities',
            'preparednessGuidance',
            'dataIntegrityNotice',
            'keyFindings',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    reportTitle?: string;
    executiveSummary?: string;
    overallDamageLevel?: string;
    affectedRegionsSummary?: string;
    responsePriorities?: string[];
    preparednessGuidance?: string[];
    dataIntegrityNotice?: string;
    keyFindings?: string[];
  };

  const overallDamageLevel = normalizeDamageClass(parsed.overallDamageLevel || dmg?.damageLevel);
  const identifiedLocations = loc?.identifiedLocations ?? [];
  const infrastructureBreakdown = dmg?.infrastructureBreakdown ?? {
    damagedBuildings: 'See Damage Assessment Agent output.',
    floodedRoads: 'See GIS Situation Map for blocked corridors.',
    affectedInfrastructure: 'Critical lifelines under review.',
  };

  const generatedAt = new Date().toLocaleString('en-IN');
  const unifiedReport: UnifiedDisasterReport = {
    id: `report-${Date.now()}`,
    scenarioId: ctx.scenarioId,
    reportTitle: parsed.reportTitle || `Unified Disaster Intelligence Report — ${ctx.scenarioName}`,
    executiveSummary:
      parsed.executiveSummary ||
      'Multi-agent synthesis completed across imagery, structural damage, location coordinates, and emergency response.',
    overallDamageLevel,
    affectedRegionsSummary: parsed.affectedRegionsSummary || ctx.regionLabel,
    infrastructureBreakdown,
    identifiedLocations,
    responsePriorities: (parsed.responsePriorities ?? rsp?.responseGuidance ?? []).slice(0, 5),
    preparednessGuidance: (parsed.preparednessGuidance ?? rsp?.preparednessSteps ?? []).slice(0, 4),
    dataIntegrityNotice:
      parsed.dataIntegrityNotice ||
      (ctx.imageryIsSimulated
        ? 'Generated from Simulated Demo imagery/scenario baselines with AI synthesis. No live ISRO or drone feed is connected.'
        : 'Generated from operator-uploaded imagery and verified/scenario GIS context with AI interpretation.'),
    provenance: 'AI-Interpreted',
    isSimulated: ctx.imageryIsSimulated,
    generatedAt,
  };

  const agentResult: OrchestratedAgentResult = {
    agentId: 'orchestrator',
    agentNumber: 5,
    title: 'Orchestrator Agent',
    roleDescription: 'Coordinates all four agents, routes inter-agent outputs & generates the Unified Disaster Report.',
    status: 'completed',
    summary: unifiedReport.executiveSummary,
    keyFindings: (parsed.keyFindings ?? []).slice(0, 4),
    damageLevel: overallDamageLevel,
    structuredNotes: {
      AgentsCoordinated: `${Object.keys(ctx.priorAgentOutputs).length}/4 Specialist Agents`,
      OverallDamage: overallDamageLevel,
      LocationsReported: `${identifiedLocations.length} mapped places`,
      ReportStatus: 'Unified Report Published',
    },
    provenance: 'AI-Interpreted',
    isSimulated: ctx.imageryIsSimulated,
    updatedAt: nowTimeLabel(),
  };

  return { agentResult, unifiedReport };
}

export async function orchestrateSingleAgentStep(
  agentId: MultiAgentId,
  ctx: OrchestratorInputContext,
  stepIndex: number
): Promise<OrchestratorStepResponse> {
  const messages: AgentCommunicationMessage[] = [];

  if (agentId === 'satellite-analysis') {
    messages.push(
      createMsg(
        stepIndex,
        'Orchestrator Agent',
        'Satellite Analysis Agent',
        'dispatch',
        `Dispatched ${ctx.sensorMode} imagery context (${ctx.imagerySourceName}) for region screening.`
      )
    );
    const agentResult = await runSatelliteAnalysisAgent(ctx);
    messages.push(
      createMsg(
        stepIndex + 1,
        'Satellite Analysis Agent',
        'Orchestrator Agent',
        'report',
        `Returned region screening (${agentResult.structuredNotes.SourceStatus}).`
      )
    );
    return { agentResult, messages };
  }

  if (agentId === 'damage-assessment') {
    messages.push(
      createMsg(
        stepIndex,
        'Orchestrator Agent',
        'Damage Assessment Agent',
        'dispatch',
        'Forwarded Satellite Analysis findings & road blockage data for Low/Medium/High damage classification.'
      )
    );
    const agentResult = await runDamageAssessmentAgent(ctx);
    messages.push(
      createMsg(
        stepIndex + 1,
        'Damage Assessment Agent',
        'Orchestrator Agent',
        'report',
        `Classified overall damage as ${agentResult.damageLevel}; delivered buildings/roads/infrastructure breakdown.`
      )
    );
    return { agentResult, messages };
  }

  if (agentId === 'location-intelligence') {
    messages.push(
      createMsg(
        stepIndex,
        'Orchestrator Agent',
        'Location Intelligence Agent',
        'dispatch',
        `Forwarded damage tier (${ctx.priorAgentOutputs['damage-assessment']?.damageLevel ?? 'Medium'}) & GIS catalog (${ctx.knownPlacesCatalog.length} sites) for geo-referencing.`
      )
    );
    const agentResult = await runLocationIntelligenceAgent(ctx);
    messages.push(
      createMsg(
        stepIndex + 1,
        'Location Intelligence Agent',
        'Orchestrator Agent',
        'report',
        `Identified ${agentResult.identifiedLocations?.length ?? 0} affected place names with coordinates for map overlay.`
      )
    );
    return { agentResult, messages };
  }

  if (agentId === 'disaster-response') {
    messages.push(
      createMsg(
        stepIndex,
        'Orchestrator Agent',
        'Disaster Response Agent',
        'dispatch',
        'Forwarded consolidated damage severity & affected place coordinates for response & preparedness planning.'
      )
    );
    const agentResult = await runDisasterResponseAgent(ctx);
    messages.push(
      createMsg(
        stepIndex + 1,
        'Disaster Response Agent',
        'Orchestrator Agent',
        'report',
        `Delivered emergency guidance & preparedness protocols for ${agentResult.structuredNotes.LeadAuthorities}.`
      )
    );
    return { agentResult, messages };
  }

  // Stage 5: Orchestrator Unified Report synthesis
  messages.push(
    createMsg(
      stepIndex,
      'Orchestrator Agent',
      'Dashboard & GIS Map',
      'synthesis',
      'Collected outputs from all 4 specialist agents and synthesized Unified Disaster Intelligence Report.'
    )
  );
  const { agentResult, unifiedReport } = await synthesizeUnifiedReport(ctx);
  return { agentResult, messages, unifiedReport };
}

export async function runFullOrchestratorPipeline(
  ctx: OrchestratorInputContext
): Promise<FullOrchestrationResponse> {
  const orderedIds: MultiAgentId[] = [
    'satellite-analysis',
    'damage-assessment',
    'location-intelligence',
    'disaster-response',
    'orchestrator',
  ];

  const collected: Partial<Record<MultiAgentId, OrchestratedAgentResult>> = {
    ...ctx.priorAgentOutputs,
  };
  const results: OrchestratedAgentResult[] = [];
  const communicationLog: AgentCommunicationMessage[] = [];
  let unifiedReport: UnifiedDisasterReport | null = null;
  let partialError: string | undefined;
  let stepCounter = 1;

  for (const agentId of orderedIds) {
    try {
      const stepRes = await orchestrateSingleAgentStep(
        agentId,
        { ...ctx, priorAgentOutputs: collected },
        stepCounter
      );
      stepCounter += stepRes.messages.length;
      collected[agentId] = stepRes.agentResult;
      results.push(stepRes.agentResult);
      communicationLog.push(...stepRes.messages);
      if (stepRes.unifiedReport) {
        unifiedReport = stepRes.unifiedReport;
      }
    } catch (err) {
      const formatted = formatAgentError(err);
      partialError = `${agentId}: ${formatted.message}`;
      communicationLog.push(
        createMsg(
          stepCounter++,
          agentId,
          'Orchestrator Agent',
          'error',
          formatted.message
        )
      );
      results.push({
        agentId,
        agentNumber: orderedIds.indexOf(agentId) + 1,
        title: agentId,
        roleDescription: 'Orchestrated stage interrupted by API error.',
        status: 'error',
        summary: formatted.message,
        keyFindings: [],
        structuredNotes: { ErrorCode: formatted.code },
        provenance: 'AI-Interpreted',
        isSimulated: ctx.imageryIsSimulated,
        errorMessage: formatted.message,
      });
      break;
    }
  }

  return {
    agents: results,
    communicationLog,
    unifiedReport,
    partialError,
  };
}
