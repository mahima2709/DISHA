import { ThinkingLevel, Type } from '@google/genai';
import type { OrchestratedAgentResult } from '../../src/types/disha.ts';
import {
  AGENT_MODEL_NAME,
  getAgentGeminiClient,
  nowTimeLabel,
  withAgentRetry,
} from './geminiClient.ts';
import type { OrchestratorInputContext } from './types.ts';

export async function runDisasterResponseAgent(
  ctx: OrchestratorInputContext
): Promise<OrchestratedAgentResult> {
  const ai = getAgentGeminiClient();
  const satOutput = ctx.priorAgentOutputs['satellite-analysis'];
  const dmgOutput = ctx.priorAgentOutputs['damage-assessment'];
  const locOutput = ctx.priorAgentOutputs['location-intelligence'];

  const locationsText =
    locOutput?.identifiedLocations
      ?.map((l) => `${l.name} (${l.damageLevel} damage at ${l.latitude}, ${l.longitude})`)
      .join('; ') || ctx.mapMarkersSummary;

  const prompt = [
    'You are Agent 4: Disaster Response Agent, coordinated by the DISHA Orchestrator Agent.',
    'Responsibility: Provide actionable emergency preparedness, rescue coordination, and response guidance tailored to the assessed damage and locations.',
    `Scenario: ${ctx.scenarioName} (${ctx.disasterType}) — ${ctx.regionLabel}`,
    `Satellite Input: ${satOutput ? satOutput.summary : ctx.imagerySummary}`,
    `Damage Classification (${dmgOutput?.damageLevel ?? 'Medium'}): ${dmgOutput ? dmgOutput.summary : 'See infrastructure context'}`,
    `Identified Affected Locations: ${locationsText}`,
    'Rules:',
    '- Align guidance with Indian disaster response protocols (NDMA, SDMA, DDMA, NDRF/SDRF, local Health & PWD).',
    '- Separate immediate emergency response actions (responseGuidance) from citizen/community preparedness steps (preparednessSteps).',
    '- Mention National Emergency Number 112 for life-threatening emergencies. Never invent fake official names or phone numbers.',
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
            keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
            responseGuidance: { type: Type.ARRAY, items: { type: Type.STRING } },
            preparednessSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            leadAuthorities: { type: Type.STRING },
            responseWindow: { type: Type.STRING },
          },
          required: [
            'summary',
            'keyFindings',
            'responseGuidance',
            'preparednessSteps',
            'leadAuthorities',
            'responseWindow',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    summary?: string;
    keyFindings?: string[];
    responseGuidance?: string[];
    preparednessSteps?: string[];
    leadAuthorities?: string;
    responseWindow?: string;
  };

  return {
    agentId: 'disaster-response',
    agentNumber: 4,
    title: 'Disaster Response Agent',
    roleDescription: 'Provides emergency preparedness, evacuation routing & response guidance.',
    status: 'completed',
    summary: parsed.summary || 'Emergency response and preparedness guidance synthesized.',
    keyFindings: (parsed.keyFindings ?? []).slice(0, 4),
    responseGuidance: (parsed.responseGuidance ?? []).slice(0, 4),
    preparednessSteps: (parsed.preparednessSteps ?? []).slice(0, 4),
    structuredNotes: {
      LeadAuthorities: parsed.leadAuthorities || `DDMA ${ctx.district}, SDRF, NDRF`,
      PriorityWindow: parsed.responseWindow || 'Immediate (0–6 hours)',
      EmergencyHelpline: '112 (India National Emergency)',
    },
    provenance: 'AI-Interpreted',
    isSimulated: ctx.imageryIsSimulated,
    updatedAt: nowTimeLabel(),
  };
}
