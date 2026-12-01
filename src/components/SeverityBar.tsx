import type { SeverityLevel } from '../types/disha';

interface SeverityBarProps {
  level: SeverityLevel;
  compact?: boolean;
}

const LEVELS: SeverityLevel[] = ['Low', 'Moderate', 'High', 'Critical'];

const LEVEL_STYLES: Record<SeverityLevel, { bar: string; text: string }> = {
  Low: { bar: 'bg-emerald-500', text: 'text-emerald-400' },
  Moderate: { bar: 'bg-sky-500', text: 'text-sky-400' },
  High: { bar: 'bg-amber-500', text: 'text-amber-400' },
  Critical: { bar: 'bg-orange-500', text: 'text-orange-400' },
};

export function SeverityBar({ level, compact = false }: SeverityBarProps) {
  const activeIdx = LEVELS.indexOf(level);
  const style = LEVEL_STYLES[level];

  if (compact) {
    return (
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-1" aria-hidden="true">
          {LEVELS.map((item, idx) => (
            <span
              key={item}
              className={`h-1.5 w-4 rounded-xs transition-colors ${
                idx <= activeIdx ? style.bar : 'bg-slate-800'
              }`}
            />
          ))}
        </div>
        <span className={`text-xs font-semibold ${style.text}`}>{level}</span>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-xs font-medium text-slate-400">Overall Disaster Severity</span>
        <span className={`text-sm font-semibold ${style.text}`}>{level} Severity</span>
      </div>
      <div className="grid grid-cols-4 gap-2" role="meter" aria-valuenow={activeIdx + 1} aria-valuemin={1} aria-valuemax={4} aria-label={`Disaster severity level: ${level}`}>
        {LEVELS.map((item, idx) => {
          const isActive = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <div key={item} className="space-y-1.5">
              <div
                className={`h-2 w-full rounded-xs transition-colors ${
                  isActive ? LEVEL_STYLES[level].bar : 'bg-slate-800/90'
                }`}
              />
              <div
                className={`text-xs ${
                  isCurrent ? `font-semibold ${style.text}` : 'text-slate-500'
                }`}
              >
                {item}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
