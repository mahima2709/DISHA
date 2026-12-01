import L from 'leaflet';
import { Crosshair, Filter, LocateFixed, MapPin, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AffectedAreaRecord,
  DataProvenance,
  DisasterScenario,
  IdentifiedLocationPoint,
  MapFeatureCategory,
  MapMarkerFeature,
  SeverityLevel,
} from '../types/disha';
import { SeverityBar } from './SeverityBar';

interface GisSituationMapProps {
  scenario: DisasterScenario;
  customMarkers: MapMarkerFeature[];
  orchestratedLocations?: IdentifiedLocationPoint[];
  onAddCustomMarker: (marker: MapMarkerFeature) => Promise<void>;
  focusedArea?: AffectedAreaRecord | null;
  focusNonce?: number;
}

interface SelectedSiteInfo {
  name: string;
  coordinatesLabel: string;
  disasterCategory: string;
  severity: SeverityLevel;
  detectedDamage: string;
  recommendedResponse: string;
  provenance: DataProvenance;
  extraNotes?: string;
}

const CATEGORY_META: Record<
  MapFeatureCategory,
  { label: string; color: string; shortCode: string }
> = {
  'affected-location': { label: 'Affected Locations', color: '#f97316', shortCode: 'AF' },
  'flood-zone': { label: 'Flood Zones', color: '#06b6d4', shortCode: 'FZ' },
  'damaged-infra': { label: 'Damaged Infrastructure', color: '#ef4444', shortCode: 'IN' },
  hospital: { label: 'Hospitals', color: '#10b981', shortCode: 'HS' },
  shelter: { label: 'Shelters', color: '#3b82f6', shortCode: 'SH' },
  'relief-centre': { label: 'Relief Centres', color: '#8b5cf6', shortCode: 'RC' },
  'blocked-road': { label: 'Blocked Roads', color: '#f59e0b', shortCode: 'BR' },
  'emergency-response': { label: 'Emergency Response', color: '#eab308', shortCode: 'ER' },
};

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as MapFeatureCategory[];

function createMarkerIcon(category: MapFeatureCategory, isSelected: boolean): L.DivIcon {
  const meta = CATEGORY_META[category];
  const ring = isSelected ? 'box-shadow: 0 0 0 3px #ffffff, 0 4px 12px rgba(0,0,0,0.6);' : 'box-shadow: 0 2px 8px rgba(0,0,0,0.6);';
  return L.divIcon({
    className: 'disha-custom-marker',
    html: `<div style="width:28px;height:28px;border-radius:6px;background:${meta.color};border:1.5px solid #070D18;color:#070D18;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;${ring}">${meta.shortCode}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function GisSituationMap({
  scenario,
  customMarkers,
  orchestratedLocations = [],
  onAddCustomMarker,
  focusedArea,
  focusNonce,
}: GisSituationMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [enabledCategories, setEnabledCategories] = useState<Set<MapFeatureCategory>>(
    new Set(ALL_CATEGORIES)
  );
  const [showPlaceNames, setShowPlaceNames] = useState(true);
  const [selectedSite, setSelectedSite] = useState<SelectedSiteInfo | null>(null);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);

  const [isPlacingPin, setIsPlacingPin] = useState(false);
  const [draftCoords, setDraftCoords] = useState<[number, number] | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftCategory, setDraftCategory] = useState<MapFeatureCategory>('affected-location');
  const [draftSeverity, setDraftSeverity] = useState<SeverityLevel>('High');
  const [draftDamage, setDraftDamage] = useState('');
  const [draftResponse, setDraftResponse] = useState('');
  const [isSavingPin, setIsSavingPin] = useState(false);

  const allMarkers = useMemo(() => {
    const baseAndCustom = [...scenario.mapMarkers, ...customMarkers];
    const extraLocations: MapMarkerFeature[] = orchestratedLocations
      .filter((loc) => loc.latitude !== null && loc.longitude !== null)
      .filter(
        (loc) =>
          !baseAndCustom.some(
            (m) =>
              m.name.toLowerCase() === loc.name.toLowerCase() ||
              (Math.abs(m.lat - loc.latitude!) < 0.0004 &&
                Math.abs(m.lng - loc.longitude!) < 0.0004)
          )
      )
      .map((loc) => ({
        id: loc.id,
        name: loc.name,
        category: 'affected-location' as const,
        lat: loc.latitude!,
        lng: loc.longitude!,
        disasterCategory: `Location Intelligence (${loc.damageLevel} Damage)`,
        severity:
          loc.damageLevel === 'High'
            ? 'Critical'
            : loc.damageLevel === 'Medium'
            ? 'Moderate'
            : 'Low',
        detectedDamage: `${loc.damageCategory} · ${loc.region}`,
        recommendedResponse: loc.recommendedResponse,
        provenance: loc.provenance,
        capacityOrNotes: `${loc.district}, ${loc.state}`,
      }));
    return [...baseAndCustom, ...extraLocations];
  }, [scenario.mapMarkers, customMarkers, orchestratedLocations]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: scenario.center,
      zoom: scenario.zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-center map when scenario switches
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setView(scenario.center, scenario.zoom, { animate: true });
    if (scenario.mapMarkers[0] && !focusedArea) {
      const m = scenario.mapMarkers[0];
      setSelectedMarkerId(m.id);
      setSelectedSite({
        name: m.name,
        coordinatesLabel: `${m.lat.toFixed(4)}° N, ${m.lng.toFixed(4)}° E`,
        disasterCategory: m.disasterCategory,
        severity: m.severity,
        detectedDamage: m.detectedDamage,
        recommendedResponse: m.recommendedResponse,
        provenance: m.provenance,
        extraNotes: m.capacityOrNotes,
      });
    }
  }, [scenario]);

  // Focus map on an affected area clicked from the Affected Areas panel or Overview
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusedArea || focusedArea.latitude === null || focusedArea.longitude === null) {
      return;
    }

    map.setView([focusedArea.latitude, focusedArea.longitude], 15, { animate: true });
    setSelectedMarkerId(focusedArea.id);
    setSelectedSite({
      name: `${focusedArea.locationName} (${focusedArea.district}, ${focusedArea.state})`,
      coordinatesLabel: `${focusedArea.latitude.toFixed(4)}° N, ${focusedArea.longitude.toFixed(4)}° E`,
      disasterCategory: `${focusedArea.disasterType} · ${focusedArea.damageCategory}`,
      severity: focusedArea.severity,
      detectedDamage: focusedArea.evidenceNotes,
      recommendedResponse: `Location Status: ${focusedArea.locationVerification} · Source: ${focusedArea.sourceBasis}`,
      provenance:
        focusedArea.damageVerification === 'Independently Verified Damage'
          ? 'Observed'
          : focusedArea.damageVerification === 'AI-Estimated Damage'
          ? 'AI-Interpreted'
          : 'Simulated Demo',
      extraNotes: `${focusedArea.damageVerification} · Last updated: ${focusedArea.lastUpdated}`,
    });
  }, [focusedArea, focusNonce]);

  // Handle click-on-map when placing a custom field marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const onMapClick = (e: L.LeafletMouseEvent) => {
      if (!isPlacingPin) return;
      setDraftCoords([e.latlng.lat, e.latlng.lng]);
    };

    map.on('click', onMapClick);
    return () => {
      map.off('click', onMapClick);
    };
  }, [isPlacingPin]);

  // Render filtered polygons, road blockages, and markers
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // Flood & impact polygons
    scenario.mapPolygons.forEach((poly) => {
      if (!enabledCategories.has(poly.category)) return;
      const color = CATEGORY_META[poly.category].color;
      const layer = L.polygon(poly.coordinates, {
        color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.22,
      });

      layer.bindTooltip(`${poly.name} (${poly.severity})`, {
        className: 'disha-leaflet-tooltip',
      });

      layer.on('click', () => {
        const centroid = poly.coordinates[0];
        setSelectedMarkerId(poly.id);
        setSelectedSite({
          name: poly.name,
          coordinatesLabel: `${centroid[0].toFixed(4)}° N, ${centroid[1].toFixed(4)}° E (Polygon)`,
          disasterCategory: CATEGORY_META[poly.category].label,
          severity: poly.severity,
          detectedDamage: poly.detectedDamage,
          recommendedResponse: poly.recommendedResponse,
          provenance: poly.provenance,
        });
      });

      layer.addTo(group);
    });

    // Blocked road polylines
    if (enabledCategories.has('blocked-road')) {
      scenario.mapBlockedRoads.forEach((road) => {
        const line = L.polyline(road.coordinates, {
          color: CATEGORY_META['blocked-road'].color,
          weight: 5,
          dashArray: '10 6',
          opacity: 0.9,
        });

        line.bindTooltip(`Blocked Road: ${road.name}`, {
          className: 'disha-leaflet-tooltip',
        });

        line.on('click', () => {
          const start = road.coordinates[0];
          setSelectedMarkerId(road.id);
          setSelectedSite({
            name: road.name,
            coordinatesLabel: `${start[0].toFixed(4)}° N, ${start[1].toFixed(4)}° E (Corridor)`,
            disasterCategory: 'Blocked Road Corridor',
            severity: road.severity,
            detectedDamage: road.detectedDamage,
            recommendedResponse: road.recommendedResponse,
            provenance: road.provenance,
          });
        });

        line.addTo(group);
      });
    }

    // Point markers with optional permanent place name labels
    allMarkers.forEach((m) => {
      if (!enabledCategories.has(m.category)) return;
      const marker = L.marker([m.lat, m.lng], {
        icon: createMarkerIcon(m.category, selectedMarkerId === m.id),
      });

      const isAffectedPlace =
        m.category === 'affected-location' ||
        m.category === 'damaged-infra' ||
        m.category === 'flood-zone';

      if (showPlaceNames && isAffectedPlace) {
        marker.bindTooltip(m.name, {
          permanent: true,
          direction: 'right',
          offset: [14, 0],
          className: 'disha-place-label',
        });
      } else {
        marker.bindTooltip(`${m.name} · ${CATEGORY_META[m.category].label}`, {
          direction: 'top',
          offset: [0, -14],
          className: 'disha-leaflet-tooltip',
        });
      }

      marker.on('click', () => {
        setSelectedMarkerId(m.id);
        setSelectedSite({
          name: m.name,
          coordinatesLabel: `${m.lat.toFixed(4)}° N, ${m.lng.toFixed(4)}° E`,
          disasterCategory: m.disasterCategory,
          severity: m.severity,
          detectedDamage: m.detectedDamage,
          recommendedResponse: m.recommendedResponse,
          provenance: m.provenance,
          extraNotes: m.capacityOrNotes,
        });
      });

      marker.addTo(group);
    });

    // Focused affected area highlight marker if selected
    if (focusedArea && focusedArea.latitude !== null && focusedArea.longitude !== null) {
      const focusPin = L.circleMarker([focusedArea.latitude, focusedArea.longitude], {
        radius: 13,
        color: '#22d3ee',
        fillColor: '#f97316',
        fillOpacity: 0.75,
        weight: 3,
      });
      focusPin.bindTooltip(
        `${focusedArea.locationName} (${focusedArea.damageVerification})`,
        {
          permanent: showPlaceNames,
          direction: 'top',
          offset: [0, -12],
          className: showPlaceNames ? 'disha-place-label' : 'disha-leaflet-tooltip',
        }
      );
      focusPin.addTo(group);
    }

    // Draft marker preview
    if (draftCoords) {
      L.circleMarker(draftCoords, {
        radius: 9,
        color: '#22d3ee',
        fillColor: '#22d3ee',
        fillOpacity: 0.45,
        weight: 2,
      }).addTo(group);
    }
  }, [scenario, allMarkers, enabledCategories, showPlaceNames, selectedMarkerId, draftCoords, focusedArea]);

  const toggleCategory = (cat: MapFeatureCategory) => {
    setEnabledCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  const handleSaveCustomMarker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftCoords || !draftName.trim()) return;
    setIsSavingPin(true);
    try {
      const newMarker: MapMarkerFeature = {
        id: `obs-m-${Date.now()}`,
        name: draftName.trim(),
        category: draftCategory,
        lat: Number(draftCoords[0].toFixed(5)),
        lng: Number(draftCoords[1].toFixed(5)),
        disasterCategory: CATEGORY_META[draftCategory].label,
        severity: draftSeverity,
        detectedDamage: draftDamage.trim() || 'Field observation recorded on GIS situation map.',
        recommendedResponse: draftResponse.trim() || 'Dispatch sector verification team.',
        provenance: 'Observed',
      };
      await onAddCustomMarker(newMarker);
      setSelectedMarkerId(newMarker.id);
      setSelectedSite({
        name: newMarker.name,
        coordinatesLabel: `${newMarker.lat.toFixed(4)}° N, ${newMarker.lng.toFixed(4)}° E`,
        disasterCategory: newMarker.disasterCategory,
        severity: newMarker.severity,
        detectedDamage: newMarker.detectedDamage,
        recommendedResponse: newMarker.recommendedResponse,
        provenance: newMarker.provenance,
      });
      setIsPlacingPin(false);
      setDraftCoords(null);
      setDraftName('');
      setDraftDamage('');
      setDraftResponse('');
    } finally {
      setIsSavingPin(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Layer Filter Controls */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-50">
              Interactive GIS Situation Map
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              OpenStreetMap geospatial layer for {scenario.regionLabel}. Click any marker, flood polygon, or road blockage to inspect response priorities.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                mapInstanceRef.current?.setView(scenario.center, scenario.zoom, { animate: true });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#091120] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LocateFixed className="h-3.5 w-3.5 text-cyan-400" />
              Recenter Sector
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlacingPin((v) => !v);
                setDraftCoords(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isPlacingPin
                  ? 'bg-orange-500 text-slate-950'
                  : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              {isPlacingPin ? 'Cancel Pin Placement' : 'Log Field Marker'}
            </button>
          </div>
        </div>

        {/* Category Filter Bar & Legend */}
        <div className="mt-4 border-t border-slate-800/80 pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
              <Filter className="h-3.5 w-3.5 text-cyan-400" />
              Map Layers &amp; Legend
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setShowPlaceNames((v) => !v)}
                className={`text-xs font-medium cursor-pointer ${
                  showPlaceNames ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {showPlaceNames ? 'Place Names: Shown' : 'Place Names: Hidden'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setEnabledCategories(
                    enabledCategories.size === ALL_CATEGORIES.length
                      ? new Set()
                      : new Set(ALL_CATEGORIES)
                  )
                }
                className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                {enabledCategories.size === ALL_CATEGORIES.length ? 'Hide All' : 'Show All'}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const active = enabledCategories.has(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-slate-700 bg-[#091120] text-slate-100'
                      : 'border-slate-800/60 bg-[#070D18] text-slate-500'
                  }`}
                >
                  <span
                    className="inline-flex h-4 w-4 items-center justify-center rounded-xs font-mono text-[9px] font-bold text-[#070D18]"
                    style={{ backgroundColor: active ? meta.color : '#334155' }}
                  >
                    {meta.shortCode}
                  </span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Map + Inspector Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-xl border border-slate-800/90 bg-[#0D1626] lg:col-span-8">
          {isPlacingPin && (
            <div className="border-b border-orange-500/40 bg-orange-950/40 px-4 py-2.5 text-xs text-orange-200 flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-orange-400 shrink-0" />
              <span>
                Click anywhere on the map to set coordinates for the new observed field marker.
              </span>
            </div>
          )}
          <div
            ref={mapContainerRef}
            className="disha-map-container h-[520px] w-full z-0"
            aria-label="Interactive OpenStreetMap disaster situation view"
          />
        </div>

        {/* Right Panel: Either New Field Marker Form OR Site Intelligence Inspector */}
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-5 lg:col-span-4">
          {isPlacingPin ? (
            <form onSubmit={handleSaveCustomMarker} className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-50">
                  Log New Field Marker
                </h2>
                <span className="text-xs text-emerald-400">Observed</span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070D18] p-2.5 font-mono text-xs text-cyan-300 tabular-nums">
                {draftCoords
                  ? `${draftCoords[0].toFixed(5)}° N, ${draftCoords[1].toFixed(5)}° E`
                  : 'Click map to select coordinates...'}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Location Name</label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="e.g., East Canal Culvert Breach"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300">Category</label>
                  <select
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as MapFeatureCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {ALL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_META[c].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">Severity</label>
                  <select
                    value={draftSeverity}
                    onChange={(e) => setDraftSeverity(e.target.value as SeverityLevel)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Low">Low</option>
                    <option value="Moderate">Moderate</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Detected Damage</label>
                <textarea
                  rows={2}
                  value={draftDamage}
                  onChange={(e) => setDraftDamage(e.target.value)}
                  placeholder="Describe observed damage or blockage..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Recommended Response</label>
                <textarea
                  rows={2}
                  value={draftResponse}
                  onChange={(e) => setDraftResponse(e.target.value)}
                  placeholder="Immediate field action required..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!draftCoords || !draftName.trim() || isSavingPin}
                className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
              >
                {isSavingPin ? 'Saving Marker...' : 'Save Marker to GIS Map'}
              </button>
            </form>
          ) : selectedSite ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-cyan-400">Site Intelligence Inspector</div>
                  <h2 className="mt-1 font-display text-base font-semibold text-slate-50">
                    {selectedSite.name}
                  </h2>
                </div>
                <MapPin className="h-4 w-4 text-cyan-400 shrink-0 mt-1" />
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3 space-y-1.5">
                <div className="text-[11px] text-slate-400">Coordinates</div>
                <div className="font-mono text-xs text-slate-100 tabular-nums">
                  {selectedSite.coordinatesLabel}
                </div>
                <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>{selectedSite.disasterCategory}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">{selectedSite.provenance}</span>
                </div>
              </div>

              <SeverityBar level={selectedSite.severity} compact />

              <div className="space-y-3 border-t border-slate-800/80 pt-3 text-xs">
                <div>
                  <div className="font-medium text-slate-400">Detected Damage</div>
                  <p className="mt-1 leading-relaxed text-slate-200">
                    {selectedSite.detectedDamage}
                  </p>
                </div>
                <div>
                  <div className="font-medium text-slate-400">Recommended Response</div>
                  <p className="mt-1 leading-relaxed text-cyan-200">
                    {selectedSite.recommendedResponse}
                  </p>
                </div>
                {selectedSite.extraNotes && (
                  <div>
                    <div className="font-medium text-slate-400">Operational Capacity</div>
                    <p className="mt-1 text-slate-300">{selectedSite.extraNotes}</p>
                  </div>
                )}
              </div>

              {/* Quick Site Directory */}
              <div className="border-t border-slate-800/80 pt-3">
                <div className="mb-2 text-xs font-medium text-slate-400">
                  Quick Jump ({allMarkers.length} Locations)
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                  {allMarkers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMarkerId(m.id);
                        setSelectedSite({
                          name: m.name,
                          coordinatesLabel: `${m.lat.toFixed(4)}° N, ${m.lng.toFixed(4)}° E`,
                          disasterCategory: m.disasterCategory,
                          severity: m.severity,
                          detectedDamage: m.detectedDamage,
                          recommendedResponse: m.recommendedResponse,
                          provenance: m.provenance,
                          extraNotes: m.capacityOrNotes,
                        });
                        mapInstanceRef.current?.setView([m.lat, m.lng], 15, { animate: true });
                      }}
                      className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                        selectedMarkerId === m.id
                          ? 'bg-cyan-500/15 text-cyan-200'
                          : 'text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="truncate">{m.name}</span>
                      <span className="ml-2 font-mono text-[10px] text-slate-400 shrink-0">
                        {CATEGORY_META[m.category].shortCode}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">
              Select any marker on the OpenStreetMap canvas to view site intelligence.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
