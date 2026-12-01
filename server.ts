import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import {
  analyzeDisasterImagery,
  generateGovernmentPetition,
  generateResiliencePlan,
  runDisasterAssistanceChat,
} from './server/gemini.ts';
import { formatAgentError } from './server/agents/geminiClient.ts';
import {
  orchestrateSingleAgentStep,
  runFullOrchestratorPipeline,
} from './server/agents/orchestratorAgent.ts';
import type { OrchestratorInputContext } from './server/agents/types.ts';
import { dishaRepository } from './server/store.ts';
import type {
  AffectedAreaRecord,
  MapMarkerFeature,
  MultiAgentId,
  MultiAgentSystemState,
  PetitionInput,
} from './src/types/disha.ts';

const PORT = Number(process.env.PORT) || 3000;

function extractErrorDetails(err: unknown): { status: number; message: string; code: string } {
  const errorObj = err as { status?: number; code?: string; message?: string };
  let msg = errorObj?.message || 'Unexpected server error occurred.';
  let parsedStatus = Number(errorObj?.status) || 0;
  let parsedCode = errorObj?.code ? String(errorObj.code) : '';

  // Unwrap JSON-encoded upstream Gemini error strings from @google/genai
  if (msg.trim().startsWith('{')) {
    try {
      const inner = JSON.parse(msg) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      if (inner?.error?.message) {
        msg = inner.error.message;
      } else if (inner?.message) {
        msg = inner.message;
      }
      if (inner?.error?.code && !parsedStatus) {
        parsedStatus = Number(inner.error.code);
      }
      if (inner?.error?.status && !parsedCode) {
        parsedCode = inner.error.status;
      }
    } catch {
      // Keep original message if not JSON
    }
  }

  if (parsedCode === 'MISSING_API_KEY' || msg.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'GEMINI_API_KEY is not configured in Settings > Secrets. Add a valid key to run live AI analysis.',
      code: 'MISSING_API_KEY',
    };
  }
  if (parsedStatus === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API quota exhausted. Please check your quota or key tier in Settings > Secrets.',
      code: 'RESOURCE_EXHAUSTED',
    };
  }
  if (parsedStatus === 403 || msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API rejected the configured key. Please verify your API key in Settings > Secrets.',
      code: 'API_KEY_INVALID',
    };
  }
  if (parsedStatus === 503 || parsedCode === 'UNAVAILABLE' || msg.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message: 'Gemini AI is temporarily experiencing high demand. Please retry your message in a few seconds.',
      code: 'SERVICE_UNAVAILABLE',
    };
  }
  if (parsedStatus === 400 || parsedCode === 'INVALID_ARGUMENT') {
    return {
      status: 400,
      message: msg,
      code: 'INVALID_ARGUMENT',
    };
  }
  return {
    status: parsedStatus >= 400 && parsedStatus < 600 ? parsedStatus : 500,
    message: msg,
    code: parsedCode || 'INTERNAL_ERROR',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      status: 'operational',
      geminiConfigured: hasGeminiKey,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/store', (_req: Request, res: Response) => {
    res.json(dishaRepository.getAll());
  });

  app.post('/api/analyze-imagery', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, sourceName, sensorMode, mediaType, scenarioContext } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        sourceName?: string;
        sensorMode?: 'Optical' | 'SAR';
        mediaType?: 'satellite-image' | 'drone-image' | 'drone-video';
        scenarioContext?: string;
      };

      if (!imageBase64 || !mimeType) {
        res.status(400).json({ error: 'imageBase64 and mimeType are required.', code: 'BAD_REQUEST' });
        return;
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const result = await analyzeDisasterImagery({
        imageBase64: cleanBase64,
        mimeType,
        sourceName: sourceName || 'Uploaded Disaster Frame',
        sensorMode: sensorMode === 'SAR' ? 'SAR' : 'Optical',
        mediaType: mediaType || 'satellite-image',
        scenarioContext: scenarioContext || 'General post-disaster assessment',
      });

      dishaRepository.saveAnalysis(result);
      res.json(result);
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.message, code: details.code });
    }
  });

  app.post('/api/agents/orchestrate-step', async (req: Request, res: Response) => {
    try {
      const { agentId, context, stepIndex } = req.body as {
        agentId?: MultiAgentId;
        context?: OrchestratorInputContext;
        stepIndex?: number;
      };

      const validAgents: MultiAgentId[] = [
        'satellite-analysis',
        'damage-assessment',
        'location-intelligence',
        'disaster-response',
        'orchestrator',
      ];

      if (!agentId || !validAgents.includes(agentId)) {
        res.status(400).json({
          error: 'Valid agentId is required (satellite-analysis, damage-assessment, location-intelligence, disaster-response, orchestrator).',
          code: 'BAD_REQUEST',
        });
        return;
      }

      if (!context || !context.scenarioName) {
        res.status(400).json({
          error: 'Orchestrator context with scenarioName is required.',
          code: 'BAD_REQUEST',
        });
        return;
      }

      const result = await orchestrateSingleAgentStep(
        agentId,
        context,
        Number(stepIndex) || 1
      );
      res.json(result);
    } catch (err) {
      const details = formatAgentError(err);
      res.status(details.status).json({ error: details.message, code: details.code });
    }
  });

  app.post('/api/agents/orchestrate', async (req: Request, res: Response) => {
    try {
      const { context } = req.body as { context?: OrchestratorInputContext };
      if (!context || !context.scenarioName) {
        res.status(400).json({
          error: 'Orchestrator context with scenarioName is required.',
          code: 'BAD_REQUEST',
        });
        return;
      }

      const result = await runFullOrchestratorPipeline(context);
      res.json(result);
    } catch (err) {
      const details = formatAgentError(err);
      res.status(details.status).json({ error: details.message, code: details.code });
    }
  });

  app.post('/api/agents/orchestrate-save', (req: Request, res: Response) => {
    const { scenarioId, state } = req.body as {
      scenarioId?: string;
      state?: MultiAgentSystemState;
    };
    if (!scenarioId || !state || !Array.isArray(state.agents)) {
      res.status(400).json({
        error: 'scenarioId and valid orchestration state are required.',
        code: 'BAD_REQUEST',
      });
      return;
    }
    const saved = dishaRepository.saveOrchestration(scenarioId, state);
    res.json(saved);
  });

  app.post('/api/petition/generate', async (req: Request, res: Response) => {
    try {
      const input = req.body as PetitionInput;
      if (!input || !input.disasterType || !input.state || !input.district) {
        res.status(400).json({
          error: 'Disaster type, state, and district are required to generate a petition.',
          code: 'BAD_REQUEST',
        });
        return;
      }

      const petition = await generateGovernmentPetition(input);
      res.json(petition);
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.message, code: details.code });
    }
  });

  app.post('/api/petitions/approve', (req: Request, res: Response) => {
    const { scenarioId, petition, reviewerName, reviewerDesignation } = req.body as {
      scenarioId?: 'urban-flood' | 'cyclone-damage';
      petition?: Parameters<typeof dishaRepository.saveApprovedPetition>[0]['petition'];
      reviewerName?: string;
      reviewerDesignation?: string;
    };

    if (!petition || !reviewerName?.trim() || !reviewerDesignation?.trim()) {
      res.status(400).json({
        error: 'Approved petition requires reviewer name, designation, and petition content.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    const record = dishaRepository.saveApprovedPetition({
      id: `pet-${Date.now()}`,
      scenarioId: scenarioId || 'urban-flood',
      petition,
      reviewerName: reviewerName.trim(),
      reviewerDesignation: reviewerDesignation.trim(),
      approvedAt: new Date().toLocaleString('en-IN'),
      submissionState: 'Approved — Ready for Official Portal Submission',
    });

    res.json(record);
  });

  app.post('/api/map/markers', (req: Request, res: Response) => {
    const marker = req.body as MapMarkerFeature;
    if (!marker || !marker.name || typeof marker.lat !== 'number' || typeof marker.lng !== 'number') {
      res.status(400).json({ error: 'Valid marker name, lat, and lng are required.', code: 'BAD_REQUEST' });
      return;
    }
    const saved = dishaRepository.saveCustomMarker({
      ...marker,
      id: marker.id || `custom-m-${Date.now()}`,
    });
    res.json(saved);
  });

  app.post('/api/resilience/generate', async (req: Request, res: Response) => {
    try {
      const { scenarioName, regionLabel, disasterType, recentFindings } = req.body as {
        scenarioName?: string;
        regionLabel?: string;
        disasterType?: string;
        recentFindings?: string;
      };
      const items = await generateResiliencePlan({
        scenarioName: scenarioName || 'Active Disaster Scenario',
        regionLabel: regionLabel || 'Indian Coastal / Urban Region',
        disasterType: disasterType || 'Multi-Hazard Disaster',
        recentFindings: recentFindings || 'Structural & flood disruption requiring multi-horizon planning.',
      });
      res.json({ recommendations: items });
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.message, code: details.code });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const { message, language, history, scenarioContext } = req.body as {
        message?: string;
        language?: 'English' | 'Tamil';
        history?: Array<{ role: 'user' | 'assistant'; text: string }>;
        scenarioContext?: string;
      };

      if (!message || !message.trim()) {
        res.status(400).json({ error: 'Message text is required.', code: 'BAD_REQUEST' });
        return;
      }

      const result = await runDisasterAssistanceChat({
        message: message.trim(),
        language: language === 'Tamil' ? 'Tamil' : 'English',
        history: Array.isArray(history) ? history : [],
        scenarioContext,
      });

      res.json(result);
    } catch (err) {
      const details = extractErrorDetails(err);
      res.status(details.status).json({ error: details.message, code: details.code });
    }
  });

  app.post('/api/geocode/reverse', async (req: Request, res: Response) => {
    const { latitude, longitude } = req.body as {
      latitude?: number;
      longitude?: number;
    };

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.json({
        verified: false,
        locationVerification: 'Unverified Location',
        locationName: 'Unverified Location',
        villageOrLocality: 'Unverified',
        townOrCity: 'Unverified',
        district: 'Unverified',
        state: 'Unverified',
        displayName: 'Invalid or missing GPS coordinates',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat.toFixed(6)
      )}&lon=${encodeURIComponent(lng.toFixed(6))}&addressdetails=1`;

      const nominatimRes = await fetch(url, {
        headers: {
          'User-Agent': 'DISHA-Disaster-Intelligence/1.0 (Emergency Command Prototype)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!nominatimRes.ok) {
        res.json({
          verified: false,
          locationVerification: 'Unverified Location',
          locationName: 'Unverified Location',
          villageOrLocality: 'Unverified',
          townOrCity: 'Unverified',
          district: 'Unverified',
          state: 'Unverified',
          displayName: `Geocoder returned HTTP ${nominatimRes.status}`,
        });
        return;
      }

      const data = (await nominatimRes.json()) as {
        display_name?: string;
        address?: Record<string, string>;
      };
      const addr = data.address || {};

      const villageOrLocality =
        addr.village ||
        addr.hamlet ||
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.residential ||
        '';
      const townOrCity =
        addr.town || addr.city || addr.municipality || addr.city_district || '';
      const district = addr.state_district || addr.county || addr.district || '';
      const state = addr.state || addr.region || '';

      const primaryName =
        villageOrLocality || townOrCity || district || data.display_name?.split(',')[0]?.trim() || '';

      if (!primaryName) {
        res.json({
          verified: false,
          locationVerification: 'Unverified Location',
          locationName: 'Unverified Location',
          villageOrLocality: 'Unverified',
          townOrCity: 'Unverified',
          district: district || 'Unverified',
          state: state || 'Unverified',
          displayName: data.display_name || 'No identifiable place found at coordinates',
        });
        return;
      }

      res.json({
        verified: true,
        locationVerification: 'Verified via Reverse Geocode',
        locationName: primaryName,
        villageOrLocality: villageOrLocality || primaryName,
        townOrCity: townOrCity || district || 'Not specified in OSM',
        district: district || townOrCity || 'Unverified District',
        state: state || addr.country || 'Unverified State',
        displayName: data.display_name || primaryName,
      });
    } catch {
      res.json({
        verified: false,
        locationVerification: 'Unverified Location',
        locationName: 'Unverified Location',
        villageOrLocality: 'Unverified',
        townOrCity: 'Unverified',
        district: 'Unverified',
        state: 'Unverified',
        displayName: 'Reverse geocoding service unreachable; marked unverified.',
      });
    }
  });

  app.get('/api/verified-datasets/sync', async (_req: Request, res: Response) => {
    const syncedAreas: AffectedAreaRecord[] = [];
    const errors: string[] = [];

    // 1. Real NASA EONET v3 natural events feed
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5500);
      const eonetRes = await fetch(
        'https://eonet.gsfc.nasa.gov/api/v3/events?limit=6&status=open',
        { signal: controller.signal }
      );
      clearTimeout(timeout);

      if (eonetRes.ok) {
        const eonetJson = (await eonetRes.json()) as {
          events?: Array<{
            id: string;
            title: string;
            categories?: Array<{ title: string }>;
            geometry?: Array<{ date: string; coordinates: number[] }>;
          }>;
        };

        for (const ev of eonetJson.events ?? []) {
          const geom = ev.geometry?.[0];
          if (!geom || !Array.isArray(geom.coordinates) || geom.coordinates.length < 2) continue;
          const [lng, lat] = geom.coordinates;
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

          const catTitle = ev.categories?.[0]?.title || 'Natural Hazard';
          const record: AffectedAreaRecord = {
            id: `eonet-${ev.id}`,
            locationName: ev.title,
            villageOrLocality: ev.title,
            townOrCity: 'See Coordinates',
            district: 'Unverified District',
            state: 'External Verified Event',
            disasterType: catTitle,
            damageCategory: catTitle.toLowerCase().includes('flood')
              ? 'Flooded Roads & Settlements'
              : catTitle.toLowerCase().includes('storm')
              ? 'Storm / Infrastructure Risk'
              : 'Hazard Observation',
            severity: 'High',
            latitude: Number(lat.toFixed(5)),
            longitude: Number(lng.toFixed(5)),
            lastUpdated: new Date(geom.date).toLocaleString('en-IN'),
            damageVerification: 'Independently Verified Damage',
            locationVerification: 'Verified Dataset',
            sourceBasis: 'NASA EONET v3 Open Natural Events Feed',
            evidenceNotes: `Observed open disaster event from NASA EONET (${catTitle}). Click to inspect coordinates on map or reverse geocode local district.`,
          };
          syncedAreas.push(dishaRepository.saveAffectedArea(record));
        }
      } else {
        errors.push(`NASA EONET returned HTTP ${eonetRes.status}`);
      }
    } catch {
      errors.push('NASA EONET feed unreachable');
    }

    // 2. Real USGS M4.5+ Earthquakes GeoJSON feed
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5500);
      const usgsRes = await fetch(
        'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
        { signal: controller.signal }
      );
      clearTimeout(timeout);

      if (usgsRes.ok) {
        const usgsJson = (await usgsRes.json()) as {
          features?: Array<{
            id: string;
            properties: { mag?: number; place?: string; time?: number };
            geometry?: { coordinates?: number[] };
          }>;
        };

        for (const feat of (usgsJson.features ?? []).slice(0, 4)) {
          const coords = feat.geometry?.coordinates;
          if (!coords || coords.length < 2) continue;
          const [lng, lat] = coords;
          const mag = feat.properties.mag ?? 4.5;
          const place = feat.properties.place || 'Unverified Seismic Location';

          const record: AffectedAreaRecord = {
            id: `usgs-${feat.id}`,
            locationName: place,
            villageOrLocality: place,
            townOrCity: 'Seismic Epicenter Region',
            district: 'Unverified District',
            state: 'USGS Seismic Catalog',
            disasterType: `Earthquake (M${mag.toFixed(1)})`,
            damageCategory: 'Seismic Infrastructure Assessment',
            severity: mag >= 6.0 ? 'Critical' : mag >= 5.2 ? 'High' : 'Moderate',
            latitude: Number(lat.toFixed(5)),
            longitude: Number(lng.toFixed(5)),
            lastUpdated: feat.properties.time
              ? new Date(feat.properties.time).toLocaleString('en-IN')
              : new Date().toLocaleString('en-IN'),
            damageVerification: 'Independently Verified Damage',
            locationVerification: place.includes('Unverified')
              ? 'Unverified Location'
              : 'Verified Dataset',
            sourceBasis: 'USGS Earthquake Hazards Program GeoJSON Feed',
            evidenceNotes: `Independently measured M${mag.toFixed(1)} seismic event at ${lat.toFixed(3)}, ${lng.toFixed(3)}.`,
          };
          syncedAreas.push(dishaRepository.saveAffectedArea(record));
        }
      } else {
        errors.push(`USGS Feed returned HTTP ${usgsRes.status}`);
      }
    } catch {
      errors.push('USGS Earthquake feed unreachable');
    }

    res.json({
      syncedCount: syncedAreas.length,
      areas: syncedAreas,
      warnings: errors,
    });
  });

  app.post('/api/affected-areas', (req: Request, res: Response) => {
    const area = req.body as AffectedAreaRecord;
    if (!area || !area.disasterType || !area.damageCategory) {
      res.status(400).json({ error: 'disasterType and damageCategory are required.', code: 'BAD_REQUEST' });
      return;
    }

    const saved = dishaRepository.saveAffectedArea({
      ...area,
      id: area.id || `area-${Date.now()}`,
      lastUpdated: area.lastUpdated || new Date().toLocaleString('en-IN'),
    });
    res.json(saved);
  });

  app.patch('/api/affected-areas/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const patch = req.body as Partial<AffectedAreaRecord>;
    const updated = dishaRepository.updateAffectedArea(id, {
      ...patch,
      lastUpdated: new Date().toLocaleString('en-IN'),
    });
    if (!updated) {
      res.status(404).json({ error: 'Affected area record not found.', code: 'NOT_FOUND' });
      return;
    }
    res.json(updated);
  });

  // Ensure unmatched /api/* routes always return JSON instead of falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'Requested API endpoint does not exist.',
      code: 'API_ROUTE_NOT_FOUND',
    });
  });

  // Ensure Express middleware errors (e.g. malformed JSON or payload limits) always return JSON on /api
  app.use(
    (
      err: Error & { status?: number; type?: string },
      req: Request,
      res: Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
        res.status(status).json({
          error: err.message || 'API server error occurred.',
          code: err.type || 'API_ERROR',
        });
        return;
      }
      next(err);
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DISHA command server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
