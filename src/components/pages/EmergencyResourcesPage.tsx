import {
  ArrowRight,
  CheckSquare,
  FileText,
  PhoneCall,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { useState } from 'react';
import type { SiteRoute } from '../../types/disha';
import { ROUTE_PATHS } from '../PublicNavbar';

interface EmergencyResourcesPageProps {
  onNavigate: (route: SiteRoute) => void;
  onOpenDashboardSection: (section: 'petition' | 'resilience' | 'overview') => void;
}

type HazardGuideKey = 'flood' | 'cyclone' | 'earthquake' | 'landslide';

const HELPLINE_DIRECTORY = [
  {
    number: '112',
    service: 'National Emergency Response System (ERSS)',
    scope: 'Pan-India unified police, fire, rescue, and medical emergency dispatch',
  },
  {
    number: '1078',
    service: 'National Disaster Management Authority (NDMA)',
    scope: 'National disaster control room and relief coordination desk',
  },
  {
    number: '1070 / 1077',
    service: 'State / District Emergency Operations Centre (SEOC / DEOC)',
    scope: 'State Disaster Management Authority & District Collector relief helpline',
  },
  {
    number: '108',
    service: 'Emergency Medical & Ambulance Service',
    scope: '24/7 emergency ambulance and trauma hospital transport',
  },
  {
    number: '101',
    service: 'Fire & Structural Rescue Service',
    scope: 'Fire suppression, collapse rescue, and hazardous electrical incidents',
  },
  {
    number: '1098',
    service: 'Childline Emergency Support',
    scope: 'Unaccompanied or vulnerable children protection during evacuations',
  },
];

const HAZARD_GUIDES: Record<
  HazardGuideKey,
  {
    title: string;
    doList: string[];
    avoidList: string[];
  }
> = {
  flood: {
    title: 'Urban & Riverine Flood Protocol',
    doList: [
      'Disconnect ground-floor main electrical breakers and LPG regulator valves before water rises.',
      'Move drinking water, prescription medicines, power banks, and identity documents to upper floors.',
      'Evacuate early when local DDMA or SDMA bulletins announce dam or river discharge alerts.',
      'Boil or chlorinate tap water after flood recession until municipal supply is certified safe.',
    ],
    avoidList: [
      'Never walk, swim, or drive through moving floodwater or submerged roads with open drains.',
      'Do not touch fallen overhead wires, damp wall switches, or submerged transformer enclosures.',
      'Avoid relying on unverified social media shelter rumors; confirm active shelters via 1077 / 112.',
    ],
  },
  cyclone: {
    title: 'Severe Cyclonic Storm & Surge Protocol',
    doList: [
      'Secure loose corrugated roofing, outdoor tanks, and window shutters before gale winds arrive.',
      'Keep battery radios, charged power banks, flashlights, and 72-hour non-perishable rations indoors.',
      'Stay inside an interior windowless room or structural shelter until official "all clear" is issued.',
    ],
    avoidList: [
      'Do not step outside during the deceptive calm of a cyclone eye; winds reverse violently soon after.',
      'Avoid sheltering beneath tin roofs, weak compound walls, or tall coastal palm trees.',
      'Stay clear of coastal low-lying shores during high-tide storm surge warnings.',
    ],
  },
  earthquake: {
    title: 'Earthquake Drop, Cover & Hold On',
    doList: [
      'Drop onto hands and knees, cover your head and neck under a sturdy desk/table, and hold on until shaking stops.',
      'Move to an open clear area away from buildings, glass facades, and utility poles once shaking subsides.',
      'Expect aftershocks and inspect gas lines and load-bearing walls before re-entering structures.',
    ],
    avoidList: [
      'Do not use elevators during or immediately after seismic tremors.',
      'Do not stand in glass doorways, balconies, or beside unanchored tall shelving.',
      'Never light matches or open flames indoors if you smell leaking cooking gas.',
    ],
  },
  landslide: {
    title: 'Hill-Slope & Landslide Safety',
    doList: [
      'Monitor hillside slopes for fresh ground cracks, tilting trees, or sudden muddy spring seepage during heavy rain.',
      'Evacuate uphill or perpendicular to the expected debris path toward stable civic shelters.',
      'Alert neighbors and local district authorities immediately on 1077 or 112 if road fissures appear.',
    ],
    avoidList: [
      'Do not remain in ground-floor rooms facing steep cut-hill embankments during continuous cloudbursts.',
      'Avoid driving along ghat roads at night during intense monsoon red alerts.',
      'Never cross active debris flows or swollen hill streams.',
    ],
  },
};

const KIT_ITEMS = [
  'Drinking water (at least 3 litres per person per day for 3 days)',
  'Water purification tablets or oral rehydration salts (ORS)',
  'Essential prescription medications & basic first-aid bandages/antiseptic',
  'Waterproof pouch with Aadhaar, medical cards, and emergency contact numbers',
  'Charged high-capacity power bank, flashlight, and spare batteries',
  'Ready-to-eat dry rations, torch whistle, and emergency thermal blanket',
];

export function EmergencyResourcesPage({
  onNavigate,
  onOpenDashboardSection,
}: EmergencyResourcesPageProps) {
  const [selectedHazard, setSelectedHazard] = useState<HazardGuideKey>('flood');
  const [checkedKit, setCheckedKit] = useState<Record<string, boolean>>({});

  const toggleKitItem = (item: string) => {
    setCheckedKit((prev) => ({ ...prev, [item]: !prev[item] }));
  };

  const completedCount = KIT_ITEMS.filter((i) => checkedKit[i]).length;
  const activeGuide = HAZARD_GUIDES[selectedHazard];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-12">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800/90 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2 max-w-2xl">
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            05 · Emergency Resources &amp; Citizen Preparedness
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
            Emergency Helplines, Readiness Checklists &amp; Civic Action
          </h1>
          <p className="text-sm text-slate-400">
            Verified Indian emergency helpline contacts, hazard-specific safety protocols, an
            interactive 72-hour household emergency kit checklist, and government petition tools.
          </p>
        </div>

        <a
          href={ROUTE_PATHS.assistant}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('assistant');
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <span>Ask AI Safety Assistant</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* National & Institutional Helplines */}
      <section className="space-y-5">
        <div className="flex items-center gap-2.5">
          <PhoneCall className="h-5 w-5 text-orange-400 shrink-0" />
          <h2 className="font-display text-xl font-bold text-slate-50">
            Official India Emergency Helplines
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HELPLINE_DIRECTORY.map((entry) => (
            <div
              key={entry.number}
              className="rounded-xl border border-slate-800 bg-[#0D1626] p-5 space-y-2"
            >
              <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                {entry.number}
              </div>
              <div className="font-display text-sm font-semibold text-slate-100">
                {entry.service}
              </div>
              <p className="text-xs leading-relaxed text-slate-400">{entry.scope}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Hazard Preparedness Protocols & Interactive Emergency Kit */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0D1626] p-6 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-xl font-bold text-slate-50">
              Hazard Response Checklists
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'flood', label: 'Flood' },
                  { key: 'cyclone', label: 'Cyclone' },
                  { key: 'earthquake', label: 'Earthquake' },
                  { key: 'landslide', label: 'Landslide' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedHazard(tab.key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    selectedHazard === tab.key
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'border border-slate-800 bg-[#091120] text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <h3 className="font-display text-base font-semibold text-cyan-200">
              {activeGuide.title}
            </h3>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2.5">
                <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                  Recommended Actions
                </div>
                <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
                  {activeGuide.doList.map((item) => (
                    <li key={item} className="rounded-lg border border-slate-800/90 bg-[#091120] p-3">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <div className="font-mono text-xs uppercase tracking-wider text-orange-300">
                  Critical Hazards to Avoid
                </div>
                <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
                  {activeGuide.avoidList.map((item) => (
                    <li key={item} className="rounded-lg border border-slate-800/90 bg-[#091120] p-3">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive 72-Hour Go-Bag Readiness */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0D1626] p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-cyan-400 shrink-0" />
              <h2 className="font-display text-lg font-bold text-slate-50">
                72-Hour Emergency Kit
              </h2>
            </div>
            <span className="font-mono text-xs text-cyan-300 tabular-nums">
              {completedCount} / {KIT_ITEMS.length} ready
            </span>
          </div>

          <p className="text-xs text-slate-400">
            Verify household evacuation supplies ahead of monsoon or cyclonic alerts.
          </p>

          <div className="space-y-2">
            {KIT_ITEMS.map((item) => {
              const checked = Boolean(checkedKit[item]);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleKitItem(item)}
                  className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-xs transition-colors cursor-pointer ${
                    checked
                      ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                      : 'border-slate-800 bg-[#091120] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-relaxed">{item}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Citizen Action & Resilience Tools Inside Command Dashboard */}
      <section className="rounded-xl border border-slate-800 bg-[#091120] p-6 sm:p-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
            <FileText className="h-4 w-4 shrink-0" />
            <span>Evidence-Grounded Civic Escalation &amp; Long-Term Resilience</span>
          </div>
          <h2 className="font-display text-xl font-bold text-slate-50">
            Need to file a formal authority petition or inspect recovery plans?
          </h2>
          <p className="text-xs leading-relaxed text-slate-400">
            Use DISHA&apos;s Command Dashboard to draft multilingual petitions in 8 Indian languages
            with PDF export, or generate drainage, bridge, and shelter resilience recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDashboardSection('petition')}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 cursor-pointer"
          >
            <span>Open Petition Generator</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboardSection('resilience')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0D1626] px-4 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
          >
            <span>View Future Resilience</span>
          </button>
        </div>
      </section>
    </div>
  );
}
