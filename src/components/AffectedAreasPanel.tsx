import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Filter,
  Globe2,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type {
  AffectedAreaRecord,
  DamageVerificationStatus,
  DisasterScenario,
  ImageryAnalysisResult,
  SeverityLevel,
} from '../types/disha';
import { extractGpsFromImageFile } from '../utils/exifGps';
import { safeFetchJson } from '../utils/safeFetchJson';
import { SeverityBar } from './SeverityBar';

interface AffectedAreasPanelProps {
  scenario: DisasterScenario;
  latestAnalysis: ImageryAnalysisResult;
  areas: AffectedAreaRecord[];
  onAddArea: (area: AffectedAreaRecord) => Promise<void>;
  onUpdateArea: (id: string, patch: Partial<AffectedAreaRecord>) => Promise<void>;
  onSyncVerifiedDatasets: () => Promise<{ syncedCount: number; warnings: string[] }>;
  onViewOnMap: (area: AffectedAreaRecord) => void;
}

const SEVERITY_OPTIONS: Array<'All' | SeverityLevel> = [
  'All',
  'Low',
  'Moderate',
  'High',
  'Critical',
];

const DAMAGE_CATEGORY_OPTIONS = [
  'Damaged Buildings',
  'Flooded Roads',
  'Damaged Infrastructure',
  'Affected Settlements',
  'Landslide Impact',
];

export function AffectedAreasPanel({
  scenario,
  latestAnalysis,
  areas,
  onAddArea,
  onUpdateArea,
  onSyncVerifiedDatasets,
  onViewOnMap,
}: AffectedAreasPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [disasterFilter, setDisasterFilter] = useState<string>('All');
  const [districtFilter, setDistrictFilter] = useState<string>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');
  const [verificationFilter, setVerificationFilter] = useState<string>('All');

  // Identify / Reverse Geocode Form State
  const [showIdentifyForm, setShowIdentifyForm] = useState(false);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [disasterTypeInput, setDisasterTypeInput] = useState(scenario.disasterType);
  const [damageCategoryInput, setDamageCategoryInput] = useState('Damaged Buildings');
  const [severityInput, setSeverityInput] = useState<SeverityLevel>(latestAnalysis.overallSeverity);
  const [evidenceNotesInput, setEvidenceNotesInput] = useState('');
  const [exifStatus, setExifStatus] = useState<string | null>(null);
  const [isIdentifying, setIsIdentifying] = useState(false);
  const [identifyError, setIdentifyError] = useState<string | null>(null);

  // Sync External Verified Feeds State
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Independent Verification Modal/Inline State
  const [verifyingAreaId, setVerifyingAreaId] = useState<string | null>(null);
  const [verificationSourceText, setVerificationSourceText] = useState('');

  const fileRef = useRef<HTMLInputElement | null>(null);

  const disasterTypes = useMemo(() => {
    const set = new Set(areas.map((a) => a.disasterType).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [areas]);

  const districts = useMemo(() => {
    const set = new Set(areas.map((a) => a.district).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [areas]);

  const filteredAreas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return areas.filter((a) => {
      if (disasterFilter !== 'All' && a.disasterType !== disasterFilter) return false;
      if (districtFilter !== 'All' && a.district !== districtFilter) return false;
      if (severityFilter !== 'All' && a.severity !== severityFilter) return false;
      if (verificationFilter !== 'All') {
        if (verificationFilter === 'Unverified Location') {
          if (a.locationVerification !== 'Unverified Location') return false;
        } else if (a.damageVerification !== verificationFilter) {
          return false;
        }
      }
      if (q) {
        const haystack = [
          a.locationName,
          a.villageOrLocality,
          a.townOrCity,
          a.district,
          a.state,
          a.damageCategory,
          a.disasterType,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [areas, searchQuery, disasterFilter, districtFilter, severityFilter, verificationFilter]);

  const counts = useMemo(() => {
    return {
      total: areas.length,
      verified: areas.filter((a) => a.damageVerification === 'Independently Verified Damage').length,
      aiEstimated: areas.filter((a) => a.damageVerification === 'AI-Estimated Damage').length,
      unverifiedLoc: areas.filter((a) => a.locationVerification === 'Unverified Location').length,
    };
  }, [areas]);

  const handleGeotaggedUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIdentifyError(null);
    const gps = await extractGpsFromImageFile(file);
    if (gps) {
      setLatInput(String(gps.latitude));
      setLngInput(String(gps.longitude));
      setExifStatus(
        `Extracted EXIF GPS from ${file.name}: ${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)}`
      );
    } else {
      setExifStatus(
        `No embedded GPS EXIF tags found in ${file.name}. Enter coordinates manually or submit without coordinates to log as Unverified Location.`
      );
    }
  };

  const handleReverseGeocodeIdentify = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsIdentifying(true);
    setIdentifyError(null);

    try {
      const hasCoords = latInput.trim() !== '' && lngInput.trim() !== '';
      const parsedLat = hasCoords ? Number(latInput.trim()) : null;
      const parsedLng = hasCoords ? Number(lngInput.trim()) : null;

      let locationName = 'Unverified Location';
      let villageOrLocality = 'Unverified';
      let townOrCity = 'Unverified';
      let district = 'Unverified District';
      let state = 'Unverified State';
      let locationVerification: AffectedAreaRecord['locationVerification'] = 'Unverified Location';
      let geocodeSourceNote = 'No GPS coordinates provided; location marked Unverified.';

      if (
        parsedLat !== null &&
        parsedLng !== null &&
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        Math.abs(parsedLat) <= 90 &&
        Math.abs(parsedLng) <= 180
      ) {
        const geoData = await safeFetchJson<{
          verified: boolean;
          locationVerification: AffectedAreaRecord['locationVerification'];
          locationName: string;
          villageOrLocality: string;
          townOrCity: string;
          district: string;
          state: string;
          displayName: string;
        }>('/api/geocode/reverse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ latitude: parsedLat, longitude: parsedLng }),
        });

        locationName = geoData.locationName || 'Unverified Location';
        villageOrLocality = geoData.villageOrLocality || 'Unverified';
        townOrCity = geoData.townOrCity || 'Unverified';
        district = geoData.district || 'Unverified District';
        state = geoData.state || 'Unverified State';
        locationVerification = geoData.verified
          ? 'Verified via Reverse Geocode'
          : 'Unverified Location';
        geocodeSourceNote = geoData.verified
          ? `OpenStreetMap Nominatim Reverse Geocode (${geoData.displayName})`
          : `Reverse geocode uncertain (${geoData.displayName}); marked Unverified.`;
      }

      const newArea: AffectedAreaRecord = {
        id: `area-${Date.now()}`,
        locationName,
        villageOrLocality,
        townOrCity,
        district,
        state,
        disasterType: disasterTypeInput.trim() || scenario.disasterType,
        damageCategory: damageCategoryInput,
        severity: severityInput,
        latitude: parsedLat !== null && Number.isFinite(parsedLat) ? Number(parsedLat.toFixed(5)) : null,
        longitude: parsedLng !== null && Number.isFinite(parsedLng) ? Number(parsedLng.toFixed(5)) : null,
        lastUpdated: new Date().toLocaleString('en-IN'),
        damageVerification: latestAnalysis.isDemonstration
          ? 'AI-Estimated Damage'
          : 'AI-Estimated Damage',
        locationVerification,
        sourceBasis: `${geocodeSourceNote} · Imagery: ${latestAnalysis.sourceName}`,
        evidenceNotes:
          evidenceNotesInput.trim() ||
          `${latestAnalysis.summary} (Detections: ${latestAnalysis.detections
            .slice(0, 3)
            .map((d) => d.label)
            .join(', ')})`,
        scenarioId: scenario.id,
      };

      await onAddArea(newArea);
      setShowIdentifyForm(false);
      setLatInput('');
      setLngInput('');
      setEvidenceNotesInput('');
      setExifStatus(null);
    } catch (err) {
      setIdentifyError(
        err instanceof Error ? err.message : 'Unable to identify affected area.'
      );
    } finally {
      setIsIdentifying(false);
    }
  };

  const handleSyncFeeds = async () => {
    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const res = await onSyncVerifiedDatasets();
      if (res.syncedCount > 0) {
        setSyncNotice(
          `Synced ${res.syncedCount} verified open disaster records from USGS / NASA EONET.${
            res.warnings.length ? ` Notes: ${res.warnings.join('; ')}` : ''
          }`
        );
      } else {
        setSyncNotice(
          res.warnings.length
            ? `Public feed sync unavailable: ${res.warnings.join('; ')}`
            : 'No new open disaster events returned.'
        );
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfirmIndependentVerification = async (areaId: string) => {
    if (!verificationSourceText.trim()) return;
    await onUpdateArea(areaId, {
      damageVerification: 'Independently Verified Damage',
      sourceBasis: `Independently Verified: ${verificationSourceText.trim()}`,
    });
    setVerifyingAreaId(null);
    setVerificationSourceText('');
  };

  const renderDamageVerificationText = (status: DamageVerificationStatus) => {
    if (status === 'Independently Verified Damage') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Independently Verified Damage
        </span>
      );
    }
    if (status === 'AI-Estimated Damage') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300">
          <Compass className="h-3.5 w-3.5 shrink-0" />
          AI-Estimated Damage
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        Synthetic Demo
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="max-w-3xl">
            <h1 className="font-display text-xl font-semibold text-slate-50">
              Affected Areas Identification
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Maps detected building damage, flooded roads, damaged infrastructure, and affected settlements to real geographical places using GPS coordinates, OpenStreetMap reverse geocoding, and verified public disaster datasets. Uncertain coordinates are marked Unverified rather than fabricated.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSyncFeeds}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#091120] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSyncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
              )}
              Sync Verified Public Feeds
            </button>
            <button
              type="button"
              onClick={() => setShowIdentifyForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {showIdentifyForm ? 'Close Identifier' : 'Identify Area via GPS / Imagery'}
            </button>
          </div>
        </div>

        {/* Summary Counters (Zero-Pill Clean Typography) */}
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-4 sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-400">Total Identified Areas</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-50 tabular-nums">
              {counts.total}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Independently Verified</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
              {counts.verified}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">AI-Estimated Damage</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-cyan-300 tabular-nums">
              {counts.aiEstimated}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Unverified Locations</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-orange-400 tabular-nums">
              {counts.unverifiedLoc}
            </div>
          </div>
        </div>

        {syncNotice && (
          <div className="mt-4 rounded-lg border border-slate-700 bg-[#070D18] p-3 text-xs text-slate-300 flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>{syncNotice}</span>
          </div>
        )}
      </section>

      {/* Identify New Affected Area via Reverse Geocoding & EXIF GPS */}
      {showIdentifyForm && (
        <form
          onSubmit={handleReverseGeocodeIdentify}
          className="space-y-4 rounded-xl border border-cyan-500/40 bg-[#0D1626] p-6"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-50">
                Reverse Geocode GPS &amp; Map Imagery Damage
              </h2>
              <p className="text-xs text-slate-400">
                Extract EXIF GPS from a geotagged drone/satellite JPEG or enter real coordinates to resolve village, town, district, and state via OpenStreetMap Nominatim.
              </p>
            </div>
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/jpg"
                onChange={handleGeotaggedUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#091120] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-cyan-400" />
                Read EXIF GPS from JPEG
              </button>
            </div>
          </div>

          {exifStatus && (
            <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3 text-xs text-cyan-300">
              {exifStatus}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Latitude (Optional)
              </label>
              <input
                type="text"
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                placeholder="e.g., 13.0827"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Longitude (Optional)
              </label>
              <input
                type="text"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                placeholder="e.g., 80.2707"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Disaster Type</label>
              <input
                type="text"
                required
                value={disasterTypeInput}
                onChange={(e) => setDisasterTypeInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Damage Category</label>
              <select
                value={damageCategoryInput}
                onChange={(e) => setDamageCategoryInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {DAMAGE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Estimated Severity</label>
              <select
                value={severityInput}
                onChange={(e) => setSeverityInput(e.target.value as SeverityLevel)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Moderate">Moderate</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Observed / AI-Detected Damage Notes
            </label>
            <input
              type="text"
              value={evidenceNotesInput}
              onChange={(e) => setEvidenceNotesInput(e.target.value)}
              placeholder={`Defaults to active imagery analysis (${latestAnalysis.sourceName})`}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {identifyError && (
            <div className="flex items-start gap-2 rounded-lg border border-orange-500/40 bg-orange-950/30 p-3 text-xs text-orange-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-orange-400 shrink-0" />
              <span>{identifyError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-400">
              If coordinates are omitted or unresolvable, DISHA marks the entry as Unverified Location rather than guessing.
            </span>
            <button
              type="submit"
              disabled={isIdentifying}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
            >
              {isIdentifying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <MapPin className="h-3.5 w-3.5" />
              )}
              {isIdentifying ? 'Reverse Geocoding...' : 'Resolve Location & Add Area'}
            </button>
          </div>
        </form>
      )}

      {/* Filters Toolbar */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <Filter className="h-3.5 w-3.5 text-cyan-400" />
          <span>Filter Affected Geographical Locations</span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search village, locality, town, state..."
              className="w-full rounded-lg border border-slate-700 bg-[#070D18] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by disaster type"
            value={disasterFilter}
            onChange={(e) => setDisasterFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            {disasterTypes.map((dt) => (
              <option key={dt} value={dt}>
                {dt === 'All' ? 'All Disaster Types' : dt}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by district"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            {districts.map((dist) => (
              <option key={dist} value={dist}>
                {dist === 'All' ? 'All Districts' : dist}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by verification status"
            value={verificationFilter}
            onChange={(e) => setVerificationFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            <option value="All">All Verification Sources</option>
            <option value="Independently Verified Damage">Independently Verified Damage</option>
            <option value="AI-Estimated Damage">AI-Estimated Damage</option>
            <option value="Unverified Location">Unverified Location</option>
            <option value="Synthetic Demo">Synthetic Demo</option>
          </select>
        </div>

        {/* Severity Segmented Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-800 bg-[#070D18] p-1">
            {SEVERITY_OPTIONS.map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  severityFilter === sev
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {sev === 'All' ? 'All Severities' : sev}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            Showing {filteredAreas.length} of {areas.length} areas
          </span>
        </div>
      </section>

      {/* Affected Areas Data List */}
      <section className="space-y-3">
        {filteredAreas.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0D1626] p-8 text-center text-xs text-slate-400">
            No affected areas match the selected disaster type, district, or severity filters.
          </div>
        ) : (
          filteredAreas.map((area) => {
            const hasCoordinates = area.latitude !== null && area.longitude !== null;
            const isLocationUnverified = area.locationVerification === 'Unverified Location';

            return (
              <article
                key={area.id}
                className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-5 transition-colors hover:border-slate-700"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2 min-w-0 flex-1">
                    {/* Top inline metadata (Zero-Pill Rule) */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {renderDamageVerificationText(area.damageVerification)}
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span
                        className={
                          isLocationUnverified ? 'text-orange-400 font-medium' : 'text-slate-300'
                        }
                      >
                        {area.locationVerification}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        Updated: {area.lastUpdated}
                      </span>
                    </div>

                    {/* Location Name & Hierarchy */}
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-50">
                        {area.locationName}
                      </h2>
                      <div className="mt-0.5 text-xs text-slate-300">
                        Locality/Village: <span className="text-slate-100">{area.villageOrLocality}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                        Town/City: <span className="text-slate-100">{area.townOrCity}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                        District: <span className="text-slate-100">{area.district}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                        State: <span className="text-slate-100">{area.state}</span>
                      </div>
                    </div>

                    {/* Disaster & Damage Details */}
                    <div className="grid grid-cols-1 gap-2 pt-1 text-xs sm:grid-cols-3">
                      <div>
                        <span className="text-slate-400">Disaster Type: </span>
                        <span className="font-medium text-slate-100">{area.disasterType}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Damage Category: </span>
                        <span className="font-medium text-slate-100">{area.damageCategory}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Coordinates: </span>
                        <span className="font-mono text-cyan-300 tabular-nums">
                          {hasCoordinates
                            ? `${area.latitude!.toFixed(4)}° N, ${area.longitude!.toFixed(4)}° E`
                            : 'Unavailable (Unverified)'}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-300">
                      {area.evidenceNotes}
                    </p>
                    <div className="text-[11px] text-slate-500">
                      Source Basis: {area.sourceBasis}
                    </div>
                  </div>

                  {/* Right Actions & Severity */}
                  <div className="flex flex-col items-start gap-3 lg:items-end shrink-0">
                    <SeverityBar level={area.severity} compact />

                    <div className="flex flex-wrap items-center gap-2">
                      {area.damageVerification === 'AI-Estimated Damage' && (
                        <button
                          type="button"
                          onClick={() =>
                            setVerifyingAreaId(verifyingAreaId === area.id ? null : area.id)
                          }
                          className="rounded-lg border border-slate-700 bg-[#091120] px-3 py-1.5 text-xs font-medium text-emerald-300 hover:border-emerald-500/50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Verify Independently
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={!hasCoordinates}
                        onClick={() => onViewOnMap(area)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        {hasCoordinates ? 'View on Interactive Map' : 'No Coordinates'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Inline Independent Verification Drawer */}
                {verifyingAreaId === area.id && (
                  <div className="mt-4 flex flex-col gap-2 border-t border-slate-800 pt-3 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={verificationSourceText}
                      onChange={(e) => setVerificationSourceText(e.target.value)}
                      placeholder="Enter independent source (e.g., DDMA Field Survey #14, IMD/State Control Bulletin)"
                      className="flex-1 rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!verificationSourceText.trim()}
                      onClick={() => handleConfirmIndependentVerification(area.id)}
                      className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Mark Independently Verified
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
