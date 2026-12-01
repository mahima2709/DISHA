import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  DetectionCategory,
  GeneratedPetition,
  ImageryAnalysisResult,
  PetitionInput,
  ResilienceRecommendation,
  SensorMode,
  SeverityLevel,
} from '../src/types/disha.ts';

export const MODEL_NAME = 'gemini-4-hydrogen';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets.'
    ) as Error & { status?: number; code?: string };
    err.status = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientGeminiError(err: unknown): boolean {
  const obj = err as { status?: number; code?: string | number; message?: string };
  const status = Number(obj?.status);
  const msg = String(obj?.message || '').toUpperCase();
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return (
    msg.includes('UNAVAILABLE') ||
    msg.includes('HIGH DEMAND') ||
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

export async function withTransientRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  const startedAt = Date.now();
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt += 1;
      const elapsed = Date.now() - startedAt;
      if (attempt > maxRetries || elapsed > 18000 || !isTransientGeminiError(err)) {
        throw err;
      }
      const delayMs = 700 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

function normalizeSeverity(val: unknown): SeverityLevel {
  if (val === 'Low' || val === 'Moderate' || val === 'High' || val === 'Critical') {
    return val;
  }
  return 'Moderate';
}

const ALLOWED_CATEGORIES: DetectionCategory[] = [
  'Flooded Zone',
  'Damaged Building',
  'Blocked Road',
  'Bridge / Infrastructure',
  'Vehicle',
  'People',
  'Landslide Area',
];

function normalizeCategory(val: unknown): DetectionCategory {
  if (typeof val === 'string') {
    const found = ALLOWED_CATEGORIES.find((c) => c.toLowerCase() === val.toLowerCase());
    if (found) return found;
  }
  return 'Damaged Building';
}

function clampBox(box: unknown): [number, number, number, number] {
  if (!Array.isArray(box) || box.length !== 4) {
    return [150, 150, 450, 450];
  }
  const nums = box.map((n) => Math.max(0, Math.min(1000, Number(n) || 0)));
  const ymin = Math.min(nums[0], nums[2]);
  const ymax = Math.max(nums[0] + 20, nums[2]);
  const xmin = Math.min(nums[1], nums[3]);
  const xmax = Math.max(nums[1] + 20, nums[3]);
  return [
    Math.round(ymin),
    Math.round(xmin),
    Math.round(Math.min(1000, ymax)),
    Math.round(Math.min(1000, xmax)),
  ];
}

export async function analyzeDisasterImagery(params: {
  imageBase64: string;
  mimeType: string;
  sourceName: string;
  sensorMode: SensorMode;
  mediaType: 'satellite-image' | 'drone-image' | 'drone-video';
  scenarioContext: string;
}): Promise<ImageryAnalysisResult> {
  const ai = getGeminiClient();

  const prompt = [
    `You are DISHA's Satellite & Drone Vision Intelligence module.`,
    `Analyze the attached ${params.sensorMode} ${params.mediaType.replace('-', ' ')} (${params.sourceName}).`,
    `Operational context: ${params.scenarioContext}`,
    `Rules for strict epistemic integrity:`,
    `- Report ONLY what is visually observable in this image. Do NOT invent coordinates, city names, or population counts unless clearly visible.`,
    `- Detect visible disaster features across categories: Flooded Zone, Damaged Building, Blocked Road, Bridge / Infrastructure, Vehicle, People, Landslide Area.`,
    `- Provide normalized bounding boxes [ymin, xmin, ymax, xmax] scaled 0 to 1000 matching exact pixel regions in this frame.`,
    `- If no disaster damage is visible, return an empty detections array and state that clearly in the summary.`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.imageBase64,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          overallSeverity: { type: Type.STRING, enum: ['Low', 'Moderate', 'High', 'Critical'] },
          affectedInfrastructureSummary: { type: Type.STRING },
          estimatedPeopleVisibleOrAtRisk: { type: Type.STRING },
          recommendedImmediateAction: { type: Type.STRING },
          detections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ALLOWED_CATEGORIES,
                },
                confidence: { type: Type.NUMBER },
                severity: { type: Type.STRING, enum: ['Low', 'Moderate', 'High', 'Critical'] },
                description: { type: Type.STRING },
                box: {
                  type: Type.ARRAY,
                  items: { type: Type.INTEGER },
                },
              },
              required: ['label', 'category', 'confidence', 'severity', 'description', 'box'],
            },
          },
        },
        required: [
          'summary',
          'overallSeverity',
          'affectedInfrastructureSummary',
          'estimatedPeopleVisibleOrAtRisk',
          'recommendedImmediateAction',
          'detections',
        ],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as {
    summary?: string;
    overallSeverity?: string;
    affectedInfrastructureSummary?: string;
    estimatedPeopleVisibleOrAtRisk?: string;
    recommendedImmediateAction?: string;
    detections?: Array<{
      label?: string;
      category?: string;
      confidence?: number;
      severity?: string;
      description?: string;
      box?: number[];
    }>;
  };

  const detections = (parsed.detections ?? []).slice(0, 12).map((d, idx) => ({
    id: `ai-det-${Date.now()}-${idx}`,
    label: d.label || `Detected Feature ${idx + 1}`,
    category: normalizeCategory(d.category),
    confidence: Math.max(0.1, Math.min(0.99, Number(d.confidence) || 0.78)),
    severity: normalizeSeverity(d.severity),
    description: d.description || 'AI-interpreted visual feature from uploaded imagery.',
    box: clampBox(d.box),
    provenance: 'AI-Interpreted' as const,
  }));

  return {
    id: `analysis-${Date.now()}`,
    sourceName: params.sourceName,
    sensorMode: params.sensorMode,
    mediaType: params.mediaType,
    summary: parsed.summary || 'Imagery analyzed by Gemini Vision.',
    overallSeverity: normalizeSeverity(parsed.overallSeverity),
    affectedInfrastructureSummary:
      parsed.affectedInfrastructureSummary || 'See detected infrastructure bounding boxes.',
    estimatedPeopleVisibleOrAtRisk:
      parsed.estimatedPeopleVisibleOrAtRisk || 'Insufficient visual resolution to count individuals reliably.',
    recommendedImmediateAction:
      parsed.recommendedImmediateAction || 'Verify flagged anomalies with ground reconnaissance teams.',
    detections,
    provenance: 'AI-Interpreted',
    analyzedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    isDemonstration: false,
  };
}

export async function generateGovernmentPetition(
  input: PetitionInput
): Promise<GeneratedPetition> {
  const ai = getGeminiClient();

  const prompt = [
    `Generate a formal, dignified Indian government disaster relief and infrastructure restoration petition in ${input.language}.`,
    `If the selected language is an Indian regional language (Hindi, Tamil, Odia, Bengali, Marathi, Telugu, Malayalam), write the full content fields naturally and formally in ${input.language} script.`,
    `Input Details:`,
    `- Disaster Type: ${input.disasterType}`,
    `- State: ${input.state}`,
    `- District: ${input.district}`,
    `- Village / City: ${input.villageOrCity}`,
    `- Affected Location: ${input.affectedLocation}`,
    `- Damage Category: ${input.damageCategory}`,
    `- Public Needs: ${input.publicNeeds}`,
    `- Supporting Evidence: ${input.supportingEvidence}`,
    `CRITICAL INTEGRITY RULES:`,
    `1. Address the petition ONLY to an authentic institutional role/department (e.g., "The District Collector & Chairperson, District Disaster Management Authority (DDMA), ${input.district}, ${input.state}").`,
    `2. NEVER invent personal names of officials, fake IAS names, fake phone numbers, fake email addresses, or fake reference numbers.`,
    `3. Clearly separate observed/submitted imagery evidence from estimated impacts. Do not claim the petition has already been submitted.`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          recipientDepartment: { type: Type.STRING },
          subject: { type: Type.STRING },
          locationDetails: { type: Type.STRING },
          disasterSituation: { type: Type.STRING },
          evidenceBasedAssessment: { type: Type.STRING },
          publicNeeds: { type: Type.STRING },
          requestedGovernmentAction: { type: Type.STRING },
          longTermPreventiveMeasures: { type: Type.STRING },
          provenanceNote: { type: Type.STRING },
        },
        required: [
          'recipientDepartment',
          'subject',
          'locationDetails',
          'disasterSituation',
          'evidenceBasedAssessment',
          'publicNeeds',
          'requestedGovernmentAction',
          'longTermPreventiveMeasures',
          'provenanceNote',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<GeneratedPetition>;

  return {
    recipientDepartment:
      parsed.recipientDepartment ||
      `The District Collector & Chairperson, DDMA, ${input.district}, ${input.state}`,
    subject:
      parsed.subject ||
      `Urgent Relief & Infrastructure Restoration Request: ${input.disasterType} at ${input.affectedLocation}`,
    locationDetails:
      parsed.locationDetails || `${input.affectedLocation}, ${input.villageOrCity}, ${input.district}, ${input.state}`,
    disasterSituation: parsed.disasterSituation || input.disasterType,
    evidenceBasedAssessment: parsed.evidenceBasedAssessment || input.supportingEvidence,
    publicNeeds: parsed.publicNeeds || input.publicNeeds,
    requestedGovernmentAction:
      parsed.requestedGovernmentAction || 'Immediate emergency response, road clearance, and relief supply dispatch.',
    longTermPreventiveMeasures:
      parsed.longTermPreventiveMeasures || 'Structural resilience upgrades and early-warning strengthening.',
    language: input.language,
    provenanceNote:
      parsed.provenanceNote ||
      'AI-drafted from operator inputs and assessment evidence. Requires human review before official submission.',
    generatedAt: new Date().toLocaleString('en-IN'),
  };
}

export async function generateResiliencePlan(params: {
  scenarioName: string;
  regionLabel: string;
  disasterType: string;
  recentFindings: string;
}): Promise<ResilienceRecommendation[]> {
  const ai = getGeminiClient();

  const domains = [
    'Infrastructure Improvements',
    'Flood Prevention',
    'Drainage Improvements',
    'Road Accessibility',
    'Emergency Shelters',
    'Hospital Accessibility',
    'Early Warning Systems',
    'Community Preparedness',
  ] as const;

  const prompt = [
    `Generate 8 structured disaster resilience recommendations (exactly one per domain) for:`,
    `Scenario: ${params.scenarioName} (${params.disasterType})`,
    `Region: ${params.regionLabel}`,
    `Assessment Summary: ${params.recentFindings}`,
    `Domains to cover: ${domains.join(', ')}.`,
    `Mix Short-Term, Medium-Term, and Long-Term timeframes realistically. Assign authentic Indian institutional departments (PWD, SDMA, DDMA, Municipal Corp, Health Dept, Water Resources).`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            domain: { type: Type.STRING, enum: [...domains] },
            timeframe: { type: Type.STRING, enum: ['Short-Term', 'Medium-Term', 'Long-Term'] },
            title: { type: Type.STRING },
            recommendation: { type: Type.STRING },
            leadDepartment: { type: Type.STRING },
            expectedImpact: { type: Type.STRING },
          },
          required: ['domain', 'timeframe', 'title', 'recommendation', 'leadDepartment', 'expectedImpact'],
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '[]').trim()) as Array<
    Omit<ResilienceRecommendation, 'id' | 'provenance'>
  >;

  return parsed.slice(0, 8).map((item, idx) => ({
    ...item,
    id: `ai-res-${Date.now()}-${idx}`,
    provenance: 'AI-Interpreted' as const,
  }));
}

export async function runDisasterAssistanceChat(params: {
  message: string;
  language: 'English' | 'Tamil';
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  scenarioContext?: string;
}): Promise<{ reply: string; timestamp: string }> {
  const ai = getGeminiClient();

  const languageDirective =
    params.language === 'Tamil'
      ? 'Respond clearly, respectfully, and naturally in Tamil (தமிழ் script). Use simple, actionable Tamil suitable for citizens and emergency volunteers.'
      : 'Respond clearly and concisely in English. If the user writes in Tamil, reply in Tamil.';

  const systemInstruction = [
    'You are the DISHA Disaster Assistance & Public Safety Chatbot.',
    'You assist citizens, responders, and officials with disaster preparedness, immediate life-safety actions, and recovery guidance for floods, cyclones, earthquakes, landslides, urban waterlogging, and utility hazards.',
    'Safety & Accuracy Rules:',
    '1. Base all safety instructions strictly on established, verified disaster management guidelines (such as NDMA, IMD, and international civil-defense standards like Drop-Cover-Hold On for earthquakes, moving to high ground and avoiding floodwater currents for floods, staying indoors away from glass during cyclone eyes, and evacuating perpendicular to landslide paths).',
    '2. For life-threatening emergencies in India, remind users to contact National Emergency Number 112 or local SDRF/DDMA control rooms.',
    '3. Never fabricate live local weather alerts, real-time river water levels, fake official names, or unverified shelter addresses.',
    '4. Use structured short numbered steps or concise bullet points so instructions are easy to read under stress.',
    '5. Support follow-up questions naturally using the conversation history.',
    params.scenarioContext ? `Active DISHA Dashboard Context: ${params.scenarioContext}` : '',
    languageDirective,
  ]
    .filter(Boolean)
    .join('\n');

  const rawHistory = params.history
    .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-16)
    .map((m) => ({
      role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: m.text.trim() }],
    }));

  // Gemini multi-turn history must begin with a user message
  const firstUserIdx = rawHistory.findIndex((m) => m.role === 'user');
  const geminiHistory = firstUserIdx >= 0 ? rawHistory.slice(firstUserIdx) : [];

  const response = await withTransientRetry(async () => {
    const chat = ai.chats.create({
      model: MODEL_NAME,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
      history: geminiHistory,
    });
    return chat.sendMessage({ message: params.message });
  });

  const reply = (response.text ?? '').trim();
  if (!reply) {
    throw new Error('Empty response received from Gemini Disaster Assistant.');
  }

  return {
    reply,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
  };
}

