import fs from 'fs';
import path from 'path';
import type {
  AffectedAreaRecord,
  ApprovedPetitionRecord,
  ImageryAnalysisResult,
  MapMarkerFeature,
  MultiAgentSystemState,
} from '../src/types/disha.ts';

export interface DishaDatabaseSchema {
  analyses: ImageryAnalysisResult[];
  approvedPetitions: ApprovedPetitionRecord[];
  customMapMarkers: MapMarkerFeature[];
  affectedAreas: AffectedAreaRecord[];
  orchestrations?: Record<string, MultiAgentSystemState>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'disha_store.json');

const EMPTY_STORE: DishaDatabaseSchema = {
  analyses: [],
  approvedPetitions: [],
  customMapMarkers: [],
  affectedAreas: [],
  orchestrations: {},
};

function ensureStore(): DishaDatabaseSchema {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      fs.writeFileSync(STORE_PATH, JSON.stringify(EMPTY_STORE, null, 2), 'utf-8');
      return { ...EMPTY_STORE };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DishaDatabaseSchema>;
    return {
      analyses: Array.isArray(parsed.analyses) ? parsed.analyses : [],
      approvedPetitions: Array.isArray(parsed.approvedPetitions) ? parsed.approvedPetitions : [],
      customMapMarkers: Array.isArray(parsed.customMapMarkers) ? parsed.customMapMarkers : [],
      affectedAreas: Array.isArray(parsed.affectedAreas) ? parsed.affectedAreas : [],
      orchestrations:
        parsed.orchestrations && typeof parsed.orchestrations === 'object'
          ? parsed.orchestrations
          : {},
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function writeStore(data: DishaDatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

export const dishaRepository = {
  getAll(): DishaDatabaseSchema {
    return ensureStore();
  },

  saveAnalysis(analysis: ImageryAnalysisResult): ImageryAnalysisResult {
    const db = ensureStore();
    db.analyses = [analysis, ...db.analyses.filter((a) => a.id !== analysis.id)].slice(0, 25);
    writeStore(db);
    return analysis;
  },

  saveApprovedPetition(record: ApprovedPetitionRecord): ApprovedPetitionRecord {
    const db = ensureStore();
    db.approvedPetitions = [record, ...db.approvedPetitions].slice(0, 50);
    writeStore(db);
    return record;
  },

  saveCustomMarker(marker: MapMarkerFeature): MapMarkerFeature {
    const db = ensureStore();
    db.customMapMarkers = [marker, ...db.customMapMarkers.filter((m) => m.id !== marker.id)].slice(0, 50);
    writeStore(db);
    return marker;
  },

  saveAffectedArea(area: AffectedAreaRecord): AffectedAreaRecord {
    const db = ensureStore();
    db.affectedAreas = [area, ...db.affectedAreas.filter((a) => a.id !== area.id)].slice(0, 100);
    writeStore(db);
    return area;
  },

  updateAffectedArea(id: string, patch: Partial<AffectedAreaRecord>): AffectedAreaRecord | null {
    const db = ensureStore();
    const existing = db.affectedAreas.find((a) => a.id === id);
    if (!existing) return null;
    const updated: AffectedAreaRecord = { ...existing, ...patch };
    db.affectedAreas = db.affectedAreas.map((a) => (a.id === id ? updated : a));
    writeStore(db);
    return updated;
  },

  saveOrchestration(scenarioId: string, state: MultiAgentSystemState): MultiAgentSystemState {
    const db = ensureStore();
    db.orchestrations = {
      ...(db.orchestrations ?? {}),
      [scenarioId]: state,
    };
    writeStore(db);
    return state;
  },
};
