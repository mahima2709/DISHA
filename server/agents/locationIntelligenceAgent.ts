import { ThinkingLevel, Type } from '@google/genai';
import type {
  DamageClassification,
  IdentifiedLocationPoint,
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
  return 'Medium';
}

export async function runLocationIntelligenceAgent(
  ctx: OrchestratorInputContext
): Promise<OrchestratedAgentResult> {
  const ai = getAgentGeminiClient();
  const satOutput = ctx.priorAgentOutputs['satellite-analysis'];
  const dmgOutput = ctx.priorAgentOutputs['damage-assessment'];

  const catalogText = ctx.knownPlacesCatalog
    .map(
      (p, idx) =>
        `[${idx + 1}] ${p.name} | lat=${p.lat.toFixed(5)}, lng=${p.lng.toFixed(5)} | category=${p.category} | severity=${p.severity} | provenance=${p.provenance} | damage=${p.detectedDamage}`
    )
    .join('\n');

  const prompt = [
    'You are Agent 3: Location Intelligence Agent, coordinated by the DISHA Orchestrator Agent.',
    'Responsibility: Identify affected place names, coordinates, and geographical regions from the Orchestrator context so they can be mapped on the GIS Situation Map.',
    `Scenario: ${ctx.scenarioName} | State: ${ctx.state} | District: ${ctx.district} | Region: ${ctx.regionLabel}`,
    `Satellite Analysis Input: ${satOutput ? satOutput.summary : ctx.imagerySummary}`,
    `Damage Assessment Input (${dmgOutput?.damageLevel ?? 'Medium'}): ${dmgOutput ? dmgOutput.summary : ctx.blockedRoadsSummary}`,
    `Available Verified & Scenario Geo-Referenced Catalog:\n${catalogText}`,
    'CRITICAL INTEGRITY RULES:',
    '- Select 3 to 6 most affected place names strictly from the provided Geo-Referenced Catalog and known geographical context above.',
    '- Use exact latitude and longitude from the catalog—never fabricate random GPS coordinates.',
    '- Return each identified location with name, region, district, state, latitude, longitude, damageLevel (Low/Medium/High), damageCategory, and recommendedResponse.',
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
            affectedRegionsSummary: { type: Type.STRING },
            keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
            identifiedLocations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  region: { type: Type.STRING },
                  district: { type: Type.STRING },
                  state: { type: Type.STRING },
                  latitude: { type: Type.NUMBER },
                  longitude: { type: Type.NUMBER },
                  damageLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
                  damageCategory: { type: Type.STRING },
                  recommendedResponse: { type: Type.STRING },
                },
                required: [
                  'name',
                  'region',
                  'district',
                  'state',
                  'latitude',
                  'longitude',
                  'damageLevel',
                  'damageCategory',
                  'recommendedResponse',
                ],
              },
            },
          },
          required: ['summary', 'affectedRegionsSummary', 'keyFindings', 'identifiedLocations'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    summary?: string;
    affectedRegionsSummary?: string;
    keyFindings?: string[];
    identifiedLocations?: Array<{
      name?: string;
      region?: string;
      district?: string;
      state?: string;
      latitude?: number;
      longitude?: number;
      damageLevel?: string;
      damageCategory?: string;
      recommendedResponse?: string;
    }>;
  };

  const rawLocs = (parsed.identifiedLocations ?? []).slice(0, 6);
  const identifiedLocations: IdentifiedLocationPoint[] = rawLocs.map((loc, idx) => {
    const lat = Number(loc.latitude);
    const lng = Number(loc.longitude);
    const validCoords = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    const matchedCatalog = ctx.knownPlacesCatalog.find(
      (c) => c.name.toLowerCase() === (loc.name || '').toLowerCase()
    );
    const finalLat = matchedCatalog ? matchedCatalog.lat : validCoords ? Number(lat.toFixed(5)) : null;
    const finalLng = matchedCatalog ? matchedCatalog.lng : validCoords ? Number(lng.toFixed(5)) : null;

    return {
      id: `loc-agent-${Date.now()}-${idx}`,
      name: loc.name || matchedCatalog?.name || `Affected Sector ${idx + 1}`,
      region: loc.region || ctx.regionLabel,
      district: loc.district || ctx.district,
      state: loc.state || ctx.state,
      latitude: finalLat,
      longitude: finalLng,
      damageLevel: normalizeDamageClass(loc.damageLevel),
      damageCategory: loc.damageCategory || matchedCatalog?.category || 'Affected Location',
      recommendedResponse:
        loc.recommendedResponse || matchedCatalog?.recommendedResponse || 'Dispatch field verification team.',
      provenance: matchedCatalog?.provenance === 'Observed' ? 'Observed' : 'AI-Interpreted',
      isVerifiedCoordinate: Boolean(matchedCatalog),
    };
  });

  return {
    agentId: 'location-intelligence',
    agentNumber: 3,
    title: 'Location Intelligence Agent',
    roleDescription: 'Identifies affected place names, GPS coordinates & geographical regions for GIS mapping.',
    status: 'completed',
    summary:
      parsed.summary ||
      `Mapped ${identifiedLocations.length} affected place names across ${ctx.district}, ${ctx.state}.`,
    keyFindings: (parsed.keyFindings ?? []).slice(0, 4),
    identifiedLocations,
    structuredNotes: {
      PlacesMapped: `${identifiedLocations.length} geo-located sites`,
      DistrictState: `${ctx.district}, ${ctx.state}`,
      Region: parsed.affectedRegionsSummary || ctx.regionLabel,
      MapSync: 'Ready for GIS Map overlay',
    },
    provenance: 'AI-Interpreted',
    isSimulated: ctx.imageryIsSimulated,
    updatedAt: nowTimeLabel(),
  };
}
