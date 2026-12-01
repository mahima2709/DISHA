import type {
  AgentCommunicationMessage,
  DataProvenance,
  MultiAgentId,
  OrchestratedAgentResult,
  ScenarioId,
  UnifiedDisasterReport,
} from '../../src/types/disha.ts';

export interface OrchestratorInputContext {
  scenarioId: ScenarioId;
  scenarioName: string;
  regionLabel: string;
  state: string;
  district: string;
  disasterType: string;
  imagerySourceName: string;
  sensorMode: 'Optical' | 'SAR';
  imageryIsSimulated: boolean;
  imagerySummary: string;
  detectionsSummary: string;
  mapMarkersSummary: string;
  blockedRoadsSummary: string;
  knownPlacesCatalog: Array<{
    name: string;
    lat: number;
    lng: number;
    category: string;
    severity: string;
    detectedDamage: string;
    recommendedResponse: string;
    provenance: DataProvenance;
  }>;
  priorAgentOutputs: Partial<Record<MultiAgentId, OrchestratedAgentResult>>;
}

export interface OrchestratorStepResponse {
  agentResult: OrchestratedAgentResult;
  messages: AgentCommunicationMessage[];
  unifiedReport?: UnifiedDisasterReport;
}

export interface FullOrchestrationResponse {
  agents: OrchestratedAgentResult[];
  communicationLog: AgentCommunicationMessage[];
  unifiedReport: UnifiedDisasterReport | null;
  partialError?: string;
}
