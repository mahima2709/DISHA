import { ThinkingLevel, Type } from '@google/genai';
import type {
  DamageClassification,
  OrchestratedAgentResult,
} from '../../src/types/disha.ts';
import {
  AGENT_MODEL_NAME,
  getAgentGeminiClient,
  nowTimeLabel,
  withAgentRetry,
} from './geminiClient.ts';
import type { OrchestratorInputContext } from './types.ts';

function normalizeDamageClass(val: unknown): DamageClassification {
  if (val === 'Low' || val === 'Medium' || val === 'High') return val;
  if (typeof val === 'string') {
    const lower = val.toLowerCase();
    if (lower.includes('high') || lower.includes('critical') || lower.includes('severe')) return 'High';
    if (lower.includes('low') || lower.includes('minor')) return 'Low';
  }
  return 'Medium';
}

export async function runDamageAssessmentAgent(
  ctx: OrchestratorInputContext
): Promise<OrchestratedAgentResult> {
  const ai = getAgentGeminiClient();
  const satOutput = ctx.priorAgentOutputs['satellite-analysis'];

  const prompt = [
    'You are Agent 2: Damage Assessment Agent, coordinated by the DISHA Orchestrator Agent.',
    'Responsibility: Identify damaged buildings, flooded roads, and affected infrastructure, and classify overall damage strictly as Low, Medium, or High.',
    `Scenario: ${ctx.scenarioName} (${ctx.disasterType}) — Region: ${ctx.regionLabel}`,
    `Orchestrator Dispatched Satellite Analysis: ${satOutput ? `${satOutput.summary} | Findings: ${satOutput.keyFindings.join('; ')}` : ctx.imagerySummary}`,
    `Blocked Roads & GIS Context: ${ctx.blockedRoadsSummary}`,
    `Detections: ${ctx.detectionsSummary}`,
    'Rules:',
    '- Classify overallDamageLevel strictly as one of: "Low", "Medium", "High".',
    '- Provide specific assessments for damagedBuildings, floodedRoads, and affectedInfrastructure.',
    '- Distinguish simulated demo observations from field-verified metrics.',
  ].join('\n');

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
            summary: { type: Type.STRING },
            overallDamageLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
            damagedBuildings: { type: Type.STRING },
            floodedRoads: { type: Type.STRING },
            affectedInfrastructure: { type: Type.STRING },
            keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'summary',
            'overallDamageLevel',
            'damagedBuildings',
            'floodedRoads',
            'affectedInfrastructure',
            'keyFindings',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    summary?: string;
    overallDamageLevel?: string;
    damagedBuildings?: string;
    floodedRoads?: string;
    affectedInfrastructure?: string;
    keyFindings?: string[];
  };

  const damageLevel = normalizeDamageClass(parsed.overallDamageLevel);

  return {
    agentId: 'damage-assessment',
    agentNumber: 2,
    title: 'Damage Assessment Agent',
    roleDescription: 'Identifies damaged buildings, flooded roads & infrastructure; classifies damage as Low, Medium, or High.',
    status: 'completed',
    summary: parsed.summary || `Damage classified as ${damageLevel} across buildings, roads, and infrastructure.`,
    keyFindings: (parsed.keyFindings ?? []).slice(0, 4),
    damageLevel,
    infrastructureBreakdown: {
      damagedBuildings: parsed.damagedBuildings || 'Residential and commercial structures require inspection.',
      floodedRoads: parsed.floodedRoads || 'Primary corridor disruption observed.',
      affectedInfrastructure: parsed.affectedInfrastructure || 'Bridges, drainage, and utility lines impacted.',
    },
    structuredNotes: {
      DamageClass: damageLevel,
      Buildings: parsed.damagedBuildings ? 'Assessed' : 'Pending',
      Roads: parsed.floodedRoads ? 'Assessed' : 'Pending',
      SourceBasis: ctx.imageryIsSimulated ? 'Simulated Demo + AI' : 'AI-Interpreted',
    },
    provenance: 'AI-Interpreted',
    isSimulated: ctx.imageryIsSimulated,
    updatedAt: nowTimeLabel(),
  };
}
