import {
  Building2,
  ClipboardCheck,
  Info,
  MapPin,
  ShieldAlert,
  Waves,
} from 'lucide-react';
import type {
  DamageClassification,
  IdentifiedLocationPoint,
  UnifiedDisasterReport,
} from '../types/disha';

interface UnifiedReportCardProps {
  report: UnifiedDisasterReport;
  onLocatePlace?: (loc: IdentifiedLocationPoint) => void;
  compact?: boolean;
}

export function getDamageBadgeClasses(level: DamageClassification): string {
  if (level === 'High') {
    return 'border-red-500/50 bg-red-500/15 text-red-300';
  }
  if (level === 'Medium') {
    return 'border-amber-500/50 bg-amber-500/15 text-amber-300';
  }
  return 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300';
}

export function UnifiedReportCard({
  report,
  onLocatePlace,
  compact = false,
}: UnifiedReportCardProps) {
  return (
    <section
      aria-label="Unified Disaster Intelligence Report"
      className="rounded-xl border border-cyan-500/30 bg-[#0D1626] p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-800/80 pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-cyan-300">
              <ClipboardCheck className="h-3.5 w-3.5" />
              ORCHESTRATOR UNIFIED REPORT
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">{report.generatedAt}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span
              className={
                report.isSimulated
                  ? 'font-medium text-amber-400'
                  : 'font-medium text-cyan-300'
              }
            >
              {report.isSimulated ? 'Simulated Demo Basis' : report.provenance}
            </span>
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-50">
            {report.reportTitle}
          </h2>
          <p className="text-xs text-slate-400">{report.affectedRegionsSummary}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-400">Damage Severity:</span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${getDamageBadgeClasses(
              report.overallDamageLevel
            )}`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            {report.overallDamageLevel} Damage
          </span>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-slate-200">
        {report.executiveSummary}
      </p>

      {/* Infrastructure Breakdown */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-300">
            <Building2 className="h-3.5 w-3.5" />
            Damaged Buildings
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {report.infrastructureBreakdown.damagedBuildings}
          </p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
            <Waves className="h-3.5 w-3.5" />
            Flooded Roads
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {report.infrastructureBreakdown.floodedRoads}
          </p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5" />
            Affected Infrastructure
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {report.infrastructureBreakdown.affectedInfrastructure}
          </p>
        </div>
      </div>

      {/* Geo-Referenced Place Names */}
      {report.identifiedLocations.length > 0 && (
        <div className="mt-4 border-t border-slate-800/80 pt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">
              Location Intelligence — Affected Place Names ({report.identifiedLocations.length})
            </span>
            <span className="text-[11px] text-slate-400">
              Click a place to locate on GIS Map
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {report.identifiedLocations.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => onLocatePlace?.(loc)}
                disabled={loc.latitude === null || loc.longitude === null || !onLocatePlace}
                className="inline-flex items-center gap-2 rounded-md border border-slate-700/90 bg-[#091120] px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 disabled:cursor-default disabled:opacity-60 cursor-pointer"
              >
                <MapPin className="h-3 w-3 text-cyan-400 shrink-0" />
                <span className="font-medium">{loc.name}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold border ${getDamageBadgeClasses(
                    loc.damageLevel
                  )}`}
                >
                  {loc.damageLevel}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Response & Preparedness Columns */}
      {!compact && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-4 md:grid-cols-2">
          <div>
            <div className="text-xs font-semibold text-cyan-300">
              Emergency Response Priorities
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              {report.responsePriorities.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold text-emerald-300">
              Preparedness &amp; Public Safety Guidance
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              {report.preparednessGuidance.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Epistemic / Simulated Disclosure */}
      <div className="mt-4 flex items-start gap-2 rounded-lg border border-slate-800 bg-[#070D18] p-3 text-[11px] text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 text-amber-400 shrink-0" />
        <span>{report.dataIntegrityNotice}</span>
      </div>
    </section>
  );
}
