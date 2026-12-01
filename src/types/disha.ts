export type SeverityLevel = 'Low' | 'Moderate' | 'High' | 'Critical';

export type DataProvenance =
  | 'Observed'
  | 'AI-Interpreted'
  | 'Estimated'
  | 'Simulated Demo';

export type ScenarioId = 'urban-flood' | 'cyclone-damage';

export type NavSection =
  | 'overview'
  | 'imagery'
  | 'affected-areas'
  | 'map'
  | 'agents'
  | 'petition'
  | 'resilience';

export type SiteRoute =
  | 'home'
  | 'monitoring'
  | 'satellite'
  | 'affected-areas'
  | 'assistant'
  | 'resources'
  | 'dashboard';

export type SensorMode = 'Optical' | 'SAR';

export type DetectionCategory =
  | 'Flooded Zone'
  | 'Damaged Building'
  | 'Blocked Road'
  | 'Bridge / Infrastructure'
  | 'Vehicle'
  | 'People'
  | 'Landslide Area';

export interface BoundingBoxDetection {
  id: string;
  label: string;
  category: DetectionCategory;
  confidence: number; // 0 to 1
  severity: SeverityLevel;
  description: string;
  /** Normalized 0..1000 coordinates [ymin, xmin, ymax, xmax] */
  box: [number, number, number, number];
  provenance: DataProvenance;
}

export interface ImageryAnalysisResult {
  id: string;
  sourceName: string;
  sensorMode: SensorMode;
  mediaType: 'satellite-image' | 'drone-image' | 'drone-video';
  summary: string;
  overallSeverity: SeverityLevel;
  affectedInfrastructureSummary: string;
  estimatedPeopleVisibleOrAtRisk: string;
  recommendedImmediateAction: string;
  detections: BoundingBoxDetection[];
  provenance: DataProvenance;
  analyzedAt: string;
  isDemonstration: boolean;
}

export type MapFeatureCategory =
  | 'affected-location'
  | 'flood-zone'
  | 'damaged-infra'
  | 'hospital'
  | 'shelter'
  | 'relief-centre'
  | 'blocked-road'
  | 'emergency-response';

export interface MapMarkerFeature {
  id: string;
  name: string;
  category: MapFeatureCategory;
  lat: number;
  lng: number;
  disasterCategory: string;
  severity: SeverityLevel;
  detectedDamage: string;
  recommendedResponse: string;
  provenance: DataProvenance;
  capacityOrNotes?: string;
}

export interface MapPolygonZone {
  id: string;
  name: string;
  category: 'flood-zone' | 'affected-location';
  coordinates: [number, number][];
  severity: SeverityLevel;
  detectedDamage: string;
  recommendedResponse: string;
  provenance: DataProvenance;
}

export interface MapRoadBlockage {
  id: string;
  name: string;
  coordinates: [number, number][];
  severity: SeverityLevel;
  detectedDamage: string;
  recommendedResponse: string;
  provenance: DataProvenance;
}

export type AgentId =
  | 'vision'
  | 'geospatial'
  | 'damage-needs'
  | 'gov-action'
  | 'petition';

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export interface AgentOutput {
  agentId: AgentId;
  agentNumber: number;
  title: string;
  task: string;
  status: AgentStatus;
  summary: string;
  keyFindings: string[];
  structuredNotes: Record<string, string>;
  provenance: DataProvenance;
  updatedAt?: string;
  errorMessage?: string;
}

export type PetitionLanguage =
  | 'English'
  | 'Hindi'
  | 'Tamil'
  | 'Odia'
  | 'Bengali'
  | 'Marathi'
  | 'Telugu'
  | 'Malayalam';

export interface PetitionInput {
  disasterType: string;
  state: string;
  district: string;
  villageOrCity: string;
  affectedLocation: string;
  damageCategory: string;
  publicNeeds: string;
  supportingEvidence: string;
  language: PetitionLanguage;
  attachedImageName?: string;
}

export interface GeneratedPetition {
  recipientDepartment: string;
  subject: string;
  locationDetails: string;
  disasterSituation: string;
  evidenceBasedAssessment: string;
  publicNeeds: string;
  requestedGovernmentAction: string;
  longTermPreventiveMeasures: string;
  language: PetitionLanguage;
  provenanceNote: string;
  generatedAt: string;
}

export interface ApprovedPetitionRecord {
  id: string;
  scenarioId: ScenarioId;
  petition: GeneratedPetition;
  reviewerName: string;
  reviewerDesignation: string;
  approvedAt: string;
  submissionState: 'Approved — Ready for Official Portal Submission';
}

export type ResilienceDomain =
  | 'Infrastructure Improvements'
  | 'Flood Prevention'
  | 'Drainage Improvements'
  | 'Road Accessibility'
  | 'Emergency Shelters'
  | 'Hospital Accessibility'
  | 'Early Warning Systems'
  | 'Community Preparedness';

export type ResilienceTimeframe = 'Short-Term' | 'Medium-Term' | 'Long-Term';

export interface ResilienceRecommendation {
  id: string;
  domain: ResilienceDomain;
  timeframe: ResilienceTimeframe;
  title: string;
  recommendation: string;
  leadDepartment: string;
  expectedImpact: string;
  provenance: DataProvenance;
}

export interface DashboardMetrics {
  totalAffectedLocations: number;
  estimatedAffectedPopulation: string;
  infrastructureDamageCount: number;
  blockedRoadsCount: number;
  criticalResponseZones: number;
  severity: SeverityLevel;
}

export type DamageClassification = 'Low' | 'Medium' | 'High';

export type MultiAgentId =
  | 'satellite-analysis'
  | 'damage-assessment'
  | 'location-intelligence'
  | 'disaster-response'
  | 'orchestrator';

export interface IdentifiedLocationPoint {
  id: string;
  name: string;
  region: string;
  district: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  damageLevel: DamageClassification;
  damageCategory: string;
  recommendedResponse: string;
  provenance: DataProvenance;
  isVerifiedCoordinate: boolean;
}

export interface AgentCommunicationMessage {
  id: string;
  step: number;
  fromAgent: string;
  toAgent: string;
  messageType: 'dispatch' | 'report' | 'synthesis' | 'error';
  summary: string;
  timestamp: string;
}

export interface InfrastructureDamageBreakdown {
  damagedBuildings: string;
  floodedRoads: string;
  affectedInfrastructure: string;
}

export interface OrchestratedAgentResult {
  agentId: MultiAgentId;
  agentNumber: number;
  title: string;
  roleDescription: string;
  status: AgentStatus;
  summary: string;
  keyFindings: string[];
  structuredNotes: Record<string, string>;
  damageLevel?: DamageClassification;
  infrastructureBreakdown?: InfrastructureDamageBreakdown;
  identifiedLocations?: IdentifiedLocationPoint[];
  responseGuidance?: string[];
  preparednessSteps?: string[];
  provenance: DataProvenance;
  isSimulated: boolean;
  updatedAt?: string;
  errorMessage?: string;
}

export interface UnifiedDisasterReport {
  id: string;
  scenarioId: ScenarioId;
  reportTitle: string;
  executiveSummary: string;
  overallDamageLevel: DamageClassification;
  affectedRegionsSummary: string;
  infrastructureBreakdown: InfrastructureDamageBreakdown;
  identifiedLocations: IdentifiedLocationPoint[];
  responsePriorities: string[];
  preparednessGuidance: string[];
  dataIntegrityNotice: string;
  provenance: DataProvenance;
  isSimulated: boolean;
  generatedAt: string;
}

export interface MultiAgentSystemState {
  agents: OrchestratedAgentResult[];
  communicationLog: AgentCommunicationMessage[];
  unifiedReport: UnifiedDisasterReport | null;
}

export interface DisasterScenario {
  id: ScenarioId;
  name: string;
  shortTitle: string;
  disasterType: string;
  regionLabel: string;
  state: string;
  district: string;
  cityOrVillage: string;
  center: [number, number];
  zoom: number;
  overviewBrief: string;
  metrics: DashboardMetrics;
  imagery: {
    beforeOpticalUrl: string;
    afterOpticalUrl: string;
    sarUrl: string;
    beforeLabel: string;
    afterLabel: string;
    sarLabel: string;
    baselineAnalysis: ImageryAnalysisResult;
  };
  mapMarkers: MapMarkerFeature[];
  mapPolygons: MapPolygonZone[];
  mapBlockedRoads: MapRoadBlockage[];
  defaultPetitionInput: PetitionInput;
  baselineAgents: AgentOutput[];
  baselineOrchestration: MultiAgentSystemState;
  baselineResilience: ResilienceRecommendation[];
}

export type ChatLanguage = 'English' | 'Tamil';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: ChatLanguage;
  timestamp: string;
  isError?: boolean;
}

export type DamageVerificationStatus =
  | 'Independently Verified Damage'
  | 'AI-Estimated Damage'
  | 'Synthetic Demo';

export type LocationVerificationStatus =
  | 'Verified via Reverse Geocode'
  | 'Verified Dataset'
  | 'Unverified Location'
  | 'Synthetic Demo';

export interface AffectedAreaRecord {
  id: string;
  locationName: string;
  villageOrLocality: string;
  townOrCity: string;
  district: string;
  state: string;
  disasterType: string;
  damageCategory: string;
  severity: SeverityLevel;
  latitude: number | null;
  longitude: number | null;
  lastUpdated: string;
  damageVerification: DamageVerificationStatus;
  locationVerification: LocationVerificationStatus;
  sourceBasis: string;
  evidenceNotes: string;
  scenarioId?: ScenarioId;
}
