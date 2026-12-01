import { AlertTriangle, Loader2, Shield, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type {
  DisasterScenario,
  ImageryAnalysisResult,
  ResilienceDomain,
  ResilienceRecommendation,
  ResilienceTimeframe,
} from '../types/disha';
import { safeFetchJson } from '../utils/safeFetchJson';

interface ResilienceIntelligenceProps {
  scenario: DisasterScenario;
  latestAnalysis: ImageryAnalysisResult;
  recommendations: ResilienceRecommendation[];
  onRecommendationsChange: (next: ResilienceRecommendation[]) => void;
}

const ALL_DOMAINS: ResilienceDomain[] = [
  'Infrastructure Improvements',
  'Flood Prevention',
  'Drainage Improvements',
  'Road Accessibility',
  'Emergency Shelters',
  'Hospital Accessibility',
  'Early Warning Systems',
  'Community Preparedness',
];

const TIMEFRAMES: Array<'All' | ResilienceTimeframe> = [
  'All',
  'Short-Term',
  'Medium-Term',
  'Long-Term',
];

const TIMEFRAME_ACCENTS: Record<ResilienceTimeframe, string> = {
  'Short-Term': 'text-orange-300',
  'Medium-Term': 'text-cyan-300',
  'Long-Term': 'text-emerald-300',
};

export function ResilienceIntelligence({
  scenario,
  latestAnalysis,
  recommendations,
  onRecommendationsChange,
}: ResilienceIntelligenceProps) {
  const [selectedTimeframe, setSelectedTimeframe] = useState<'All' | ResilienceTimeframe>('All');
  const [selectedDomain, setSelectedDomain] = useState<'All' | ResilienceDomain>('All');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = recommendations.filter((item) => {
    const matchTime = selectedTimeframe === 'All' || item.timeframe === selectedTimeframe;
    const matchDomain = selectedDomain === 'All' || item.domain === selectedDomain;
    return matchTime && matchDomain;
  });

  const handleGenerateTailoredPlan = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const data = await safeFetchJson<{ recommendations?: ResilienceRecommendation[] }>(
        '/api/resilience/generate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenarioName: scenario.name,
            regionLabel: scenario.regionLabel,
            disasterType: scenario.disasterType,
            recentFindings: `${latestAnalysis.summary} Infrastructure: ${latestAnalysis.affectedInfrastructureSummary}`,
          }),
        }
      );
      if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
        onRecommendationsChange(data.recommendations);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Resilience generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-50">
              Future Resilience Intelligence
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Strategic short-term, medium-term, and long-term engineering, medical, early-warning, and community preparedness measures for {scenario.regionLabel}.
            </p>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateTailoredPlan}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {isGenerating ? 'Synthesizing Plan...' : 'Generate AI Resilience Plan'}
          </button>
        </div>

        {/* Timeframe & Domain Filters */}
        <div className="mt-5 flex flex-col gap-3 border-t border-slate-800/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-800 bg-[#070D18] p-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setSelectedTimeframe(tf)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTimeframe === tf
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tf === 'All' ? 'All Horizons' : tf}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="resilience-domain" className="text-xs text-slate-400 whitespace-nowrap">
              Domain:
            </label>
            <select
              id="resilience-domain"
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value as 'All' | ResilienceDomain)}
              className="rounded-lg border border-slate-700 bg-[#070D18] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              <option value="All">All 8 Resilience Domains</option>
              {ALL_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-orange-500/40 bg-orange-950/30 p-3 text-xs text-orange-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 text-orange-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Recommendations Grid */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-800 bg-[#0D1626] p-6 text-center text-xs text-slate-400">
            No resilience recommendations match the selected horizon and domain filter.
          </div>
        ) : (
          filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#0D1626] p-5"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Shield className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    <span className="font-medium">{item.domain}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold ${TIMEFRAME_ACCENTS[item.timeframe]}`}>
                      {item.timeframe}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-500">{item.provenance}</span>
                  </div>
                </div>

                <h2 className="font-display text-base font-semibold text-slate-50">
                  {item.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-300">
                  {item.recommendation}
                </p>
              </div>

              <div className="mt-4 space-y-1.5 border-t border-slate-800/80 pt-3 text-xs">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-slate-400 shrink-0">Lead Authority</span>
                  <span className="text-right font-medium text-slate-200">{item.leadDepartment}</span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-slate-400 shrink-0">Expected Outcome</span>
                  <span className="text-right text-cyan-300">{item.expectedImpact}</span>
                </div>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
