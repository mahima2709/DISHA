import { ThinkingLevel, Type } from '@google/genai';
import type { OrchestratedAgentResult } from '../../src/types/disha.ts';
import {
  AGENT_MODEL_NAME,
  getAgentGeminiClient,
  nowTimeLabel,
  withAgentRetry,
} from './geminiClient.ts';
import type { OrchestratorInputContext } from './types.ts';

export async function runSatelliteAnalysisAgent(
  ctx: OrchestratorInputContext
): Promise<OrchestratedAgentResult> {
  const ai = getAgentGeminiClient();

  const sourceLabel = ctx.imageryIsSimulated
    ? 'Simulated Demo Satellite/Drone Imagery (no live ISRO/UAV feed connected)'
    : 'Operator-Uploaded Aerial/Satellite Imagery';

  const prompt = [
    'You are Agent 1: Satellite Analysis Agent, coordinated by the DISHA Orchestrator Agent.',
    'Responsibility: Analyze available satellite and drone imagery evidence to identify potentially affected regions, water/wind/structural signatures, and sensor coverage gaps.',
    `Scenario: ${ctx.scenarioName} (${ctx.disasterType}) — Region: ${ctx.regionLabel}`,
    `Imagery Source: ${ctx.imagerySourceName} | Sensor: ${ctx.sensorMode} | Source Status: ${sourceLabel}`,
    `Imagery Summary: ${ctx.imagerySummary}`,
    `Visual Detections: ${ctx.detectionsSummary || 'None provided'}`,
    'Integrity Rules:',
    '- Never claim live ISRO, Bhuvan, or live drone telemetry feeds are connected.',
    '- Clearly state whether the analyzed imagery is a Simulated Demo baseline or a user-uploaded frame.',
    '- Keep findings concise, technical, and factual.',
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
            affectedZonesIdentified: { type: Type.STRING },
            sensorConfidenceNote: { type: Type.STRING },
          },
          required: ['summary', 'keyFindings', 'affectedZonesIdentified', 'sensorConfidenceNote'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    summary?: string;
    keyFindings?: string[];
    affectedZonesIdentified?: string;
    sensorConfidenceNote?: string;
  };

  return {
    agentId: 'satellite-analysis',
    agentNumber: 1,
    title: 'Satellite Analysis Agent',
    roleDescription: 'Analyses available satellite & drone imagery to identify potentially affected regions.',
    status: 'completed',
    summary: parsed.summary || 'Imagery screening completed for potentially affected regions.',
    keyFindings: (parsed.keyFindings ?? []).slice(0, 4),
    structuredNotes: {
      SensorMode: ctx.sensorMode,
      SourceStatus: ctx.imageryIsSimulated ? 'Simulated Demo Imagery' : 'User Upload (AI-Interpreted)',
      RegionsFlagged: parsed.affectedZonesIdentified || ctx.regionLabel,
      ConfidenceNote: parsed.sensorConfidenceNote || 'Visual screening complete',
    },
    provenance: 'AI-Interpreted',
    isSimulated: ctx.imageryIsSimulated,
    updatedAt: nowTimeLabel(),
  };
}
