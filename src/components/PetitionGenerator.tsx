import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  ApprovedPetitionRecord,
  DisasterScenario,
  GeneratedPetition,
  ImageryAnalysisResult,
  PetitionInput,
  PetitionLanguage,
} from '../types/disha';
import { safeFetchJson } from '../utils/safeFetchJson';

interface PetitionGeneratorProps {
  scenario: DisasterScenario;
  latestAnalysis: ImageryAnalysisResult;
  prefilledEvidence?: string | null;
  approvedPetitions: ApprovedPetitionRecord[];
  onPetitionApproved: (record: ApprovedPetitionRecord) => void;
}

const LANGUAGES: PetitionLanguage[] = [
  'English',
  'Hindi',
  'Tamil',
  'Odia',
  'Bengali',
  'Marathi',
  'Telugu',
  'Malayalam',
];

function buildInitialDraft(input: PetitionInput, scenario: DisasterScenario): GeneratedPetition {
  return {
    recipientDepartment: `The District Collector & Chairperson, District Disaster Management Authority (DDMA), ${input.district}, ${input.state}`,
    subject: `Urgent Relief, Road Restoration & Preventive Action Petition — ${input.disasterType} in ${input.villageOrCity}`,
    locationDetails: `${input.affectedLocation}, ${input.villageOrCity}, ${input.district} District, ${input.state}`,
    disasterSituation: `${input.disasterType} has severely disrupted daily life, emergency transit, and civic utilities across ${input.affectedLocation}.`,
    evidenceBasedAssessment: `${input.supportingEvidence} (Baseline reference: ${scenario.name} · Clearly tagged as Synthetic Demo unless replaced by verified field observations).`,
    publicNeeds: input.publicNeeds,
    requestedGovernmentAction:
      '1. Immediate deployment of SDRF/NDRF rescue and road clearance units.\n2. Dispatch of potable drinking water, medical relief camps, and backup power for critical health centres.\n3. Rapid structural safety audit of damaged bridges, culverts, and electrical feeders.',
    longTermPreventiveMeasures:
      '1. Upgrade stormwater drainage and flood-resilient road causeways.\n2. Reinforce critical utility corridors and cyclone-safe community shelters.\n3. Strengthen localized early-warning dissemination.',
    language: input.language,
    provenanceNote:
      'Baseline draft prepared from scenario inputs. Click "Generate Formal Petition with AI" for full tailored drafting or regional language translation.',
    generatedAt: 'Draft Preview',
  };
}

function formatPetitionPlainText(p: GeneratedPetition): string {
  return [
    'FORMAL GOVERNMENT RELIEF & INFRASTRUCTURE PETITION',
    `Language: ${p.language}`,
    `Generated: ${p.generatedAt}`,
    '',
    `TO:\n${p.recipientDepartment}`,
    '',
    `SUBJECT:\n${p.subject}`,
    '',
    `1. LOCATION DETAILS:\n${p.locationDetails}`,
    '',
    `2. DISASTER SITUATION:\n${p.disasterSituation}`,
    '',
    `3. EVIDENCE-BASED DAMAGE ASSESSMENT:\n${p.evidenceBasedAssessment}`,
    '',
    `4. URGENT PUBLIC NEEDS:\n${p.publicNeeds}`,
    '',
    `5. REQUESTED GOVERNMENT ACTION:\n${p.requestedGovernmentAction}`,
    '',
    `6. LONG-TERM PREVENTIVE MEASURES:\n${p.longTermPreventiveMeasures}`,
    '',
    `DATA INTEGRITY NOTE:\n${p.provenanceNote}`,
  ].join('\n');
}

export function PetitionGenerator({
  scenario,
  latestAnalysis,
  prefilledEvidence,
  approvedPetitions,
  onPetitionApproved,
}: PetitionGeneratorProps) {
  const [formInput, setFormInput] = useState<PetitionInput>(scenario.defaultPetitionInput);
  const [attachedImageUrl, setAttachedImageUrl] = useState<string>(scenario.imagery.afterOpticalUrl);
  const [petition, setPetition] = useState<GeneratedPetition>(() =>
    buildInitialDraft(scenario.defaultPetitionInput, scenario)
  );
  const [viewTab, setViewTab] = useState<'preview' | 'edit'>('preview');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Human Approval Gate state
  const [humanVerified, setHumanVerified] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerDesignation, setReviewerDesignation] = useState('');
  const [isApproving, setIsApproving] = useState(false);
  const [approvalSuccess, setApprovalSuccess] = useState<string | null>(null);

  useEffect(() => {
    const nextInput: PetitionInput = {
      ...scenario.defaultPetitionInput,
      supportingEvidence:
        prefilledEvidence ||
        `${latestAnalysis.summary} (${latestAnalysis.provenance})`,
      attachedImageName: latestAnalysis.sourceName,
    };
    setFormInput(nextInput);
    setAttachedImageUrl(scenario.imagery.afterOpticalUrl);
    setPetition(buildInitialDraft(nextInput, scenario));
    setHumanVerified(false);
    setApprovalSuccess(null);
  }, [scenario, prefilledEvidence, latestAnalysis]);

  const handleEvidenceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedImageUrl(reader.result as string);
      setFormInput((prev) => ({ ...prev, attachedImageName: file.name }));
    };
    reader.readAsDataURL(file);
  };

  const handleGeneratePetition = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    setErrorMsg(null);
    setApprovalSuccess(null);
    setHumanVerified(false);

    try {
      const data = await safeFetchJson<GeneratedPetition>('/api/petition/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formInput),
      });
      setPetition(data);
      setViewTab('preview');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate petition.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(formatPetitionPlainText(petition));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    if (petition.language === 'English') {
      const margin = 48;
      const contentWidth = pageWidth - margin * 2;
      let y = 52;

      const writeBlock = (heading: string, body: string) => {
        if (y > pageHeight - 100) {
          doc.addPage();
          y = 52;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(heading, margin, y);
        y += 15;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(body, contentWidth) as string[];
        for (const line of lines) {
          if (y > pageHeight - 50) {
            doc.addPage();
            y = 52;
          }
          doc.text(line, margin, y);
          y += 14;
        }
        y += 10;
      };

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(8, 47, 73);
      doc.text('DISHA — OFFICIAL DISASTER RELIEF & ACTION PETITION', margin, y);
      y += 18;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Generated: ${petition.generatedAt}  |  Approval Status: ${
          humanVerified ? 'Human Verified' : 'Draft — Pending Human Approval'
        }`,
        margin,
        y
      );
      y += 22;

      writeBlock('TO (RECIPIENT DEPARTMENT)', petition.recipientDepartment);
      writeBlock('SUBJECT', petition.subject);
      writeBlock('1. LOCATION DETAILS', petition.locationDetails);
      writeBlock('2. DISASTER SITUATION', petition.disasterSituation);
      writeBlock('3. EVIDENCE-BASED DAMAGE ASSESSMENT', petition.evidenceBasedAssessment);
      writeBlock('4. URGENT PUBLIC NEEDS', petition.publicNeeds);
      writeBlock('5. REQUESTED GOVERNMENT ACTION', petition.requestedGovernmentAction);
      writeBlock('6. LONG-TERM PREVENTIVE MEASURES', petition.longTermPreventiveMeasures);
      writeBlock('DATA INTEGRITY & PROVENANCE NOTE', petition.provenanceNote);

      doc.save(`DISHA_Petition_${formInput.district}_${formInput.language}.pdf`);
      return;
    }

    // For Indian regional scripts, render crisp Unicode text onto a high-DPI canvas and embed in PDF
    const canvas = document.createElement('canvas');
    const scale = 2;
    const widthPx = 794;
    const heightPx = 1123;
    canvas.width = widthPx * scale;
    canvas.height = heightPx * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, widthPx, heightPx);

      let cursorY = 54;
      const maxTextWidth = widthPx - 96;

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`DISHA — ${petition.language} Petition Draft`, 48, cursorY);
      cursorY += 24;

      ctx.fillStyle = '#475569';
      ctx.font = '12px sans-serif';
      ctx.fillText(`Generated: ${petition.generatedAt}`, 48, cursorY);
      cursorY += 28;

      const sections: Array<[string, string]> = [
        ['Recipient', petition.recipientDepartment],
        ['Subject', petition.subject],
        ['Location', petition.locationDetails],
        ['Disaster Situation', petition.disasterSituation],
        ['Evidence-Based Assessment', petition.evidenceBasedAssessment],
        ['Public Needs', petition.publicNeeds],
        ['Requested Action', petition.requestedGovernmentAction],
        ['Preventive Measures', petition.longTermPreventiveMeasures],
      ];

      for (const [label, content] of sections) {
        if (cursorY > heightPx - 80) break;
        ctx.fillStyle = '#0369a1';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(label, 48, cursorY);
        cursorY += 18;

        ctx.fillStyle = '#1e293b';
        ctx.font = '13px sans-serif';
        const words = content.split(/\s+/);
        let line = '';
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > maxTextWidth) {
            ctx.fillText(line, 48, cursorY);
            cursorY += 18;
            line = w;
          } else {
            line = test;
          }
        }
        if (line) {
          ctx.fillText(line, 48, cursorY);
          cursorY += 18;
        }
        cursorY += 10;
      }

      const imgData = canvas.toDataURL('image/png');
      doc.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight);
    }

    doc.save(`DISHA_Petition_${formInput.district}_${formInput.language}.pdf`);
  };

  const handleRecordApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!humanVerified || !reviewerName.trim() || !reviewerDesignation.trim()) return;
    setIsApproving(true);
    setErrorMsg(null);
    try {
      const data = await safeFetchJson<ApprovedPetitionRecord>('/api/petitions/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioId: scenario.id,
          petition,
          reviewerName,
          reviewerDesignation,
        }),
      });
      onPetitionApproved(data);
      setApprovalSuccess(
        `Petition verified by ${reviewerName.trim()} (${reviewerDesignation.trim()}) and saved locally as Ready for Official Portal Submission.`
      );
      setReviewerName('');
      setReviewerDesignation('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Approval recording failed.');
    } finally {
      setIsApproving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-50">
              Government Petition Generator
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Generate evidence-grounded, multilingual petitions addressed to institutional disaster authorities with mandatory human approval before recording.
            </p>
          </div>
          <div className="text-xs text-amber-400">
            Human Verification Required · Never fabricates official names
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left 5 cols: Input Parameters */}
        <form
          onSubmit={handleGeneratePetition}
          className="space-y-4 rounded-xl border border-slate-800/90 bg-[#0D1626] p-6 xl:col-span-5"
        >
          <h2 className="font-display text-base font-semibold text-slate-50">
            Incident &amp; Authority Parameters
          </h2>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Disaster Type</label>
              <input
                type="text"
                required
                value={formInput.disasterType}
                onChange={(e) => setFormInput({ ...formInput, disasterType: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Petition Language</label>
              <select
                value={formInput.language}
                onChange={(e) =>
                  setFormInput({ ...formInput, language: e.target.value as PetitionLanguage })
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">State</label>
              <input
                type="text"
                required
                value={formInput.state}
                onChange={(e) => setFormInput({ ...formInput, state: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">District</label>
              <input
                type="text"
                required
                value={formInput.district}
                onChange={(e) => setFormInput({ ...formInput, district: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Village / City</label>
              <input
                type="text"
                required
                value={formInput.villageOrCity}
                onChange={(e) => setFormInput({ ...formInput, villageOrCity: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Affected Location</label>
            <input
              type="text"
              required
              value={formInput.affectedLocation}
              onChange={(e) => setFormInput({ ...formInput, affectedLocation: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Damage Category</label>
            <input
              type="text"
              required
              value={formInput.damageCategory}
              onChange={(e) => setFormInput({ ...formInput, damageCategory: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Urgent Public Needs</label>
            <textarea
              rows={3}
              required
              value={formInput.publicNeeds}
              onChange={(e) => setFormInput({ ...formInput, publicNeeds: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Supporting Imagery &amp; Assessment Evidence
            </label>
            <textarea
              rows={3}
              required
              value={formInput.supportingEvidence}
              onChange={(e) => setFormInput({ ...formInput, supportingEvidence: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {/* Attached Supporting Image */}
          <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 truncate">
                Evidence Image: {formInput.attachedImageName || 'Scenario Reference'}
              </span>
              <label className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 cursor-pointer shrink-0">
                <Upload className="h-3.5 w-3.5" />
                <span>Attach Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleEvidenceImageUpload}
                  className="hidden"
                />
              </label>
            </div>
            <img
              src={attachedImageUrl}
              alt="Supporting disaster evidence"
              referrerPolicy="no-referrer"
              className="mt-2.5 h-28 w-full rounded object-cover border border-slate-800"
            />
          </div>

          <button
            type="submit"
            disabled={isGenerating}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {isGenerating ? `Drafting in ${formInput.language}...` : 'Generate Formal Petition with AI'}
          </button>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-orange-500/40 bg-orange-950/30 p-3 text-xs text-orange-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-orange-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

        {/* Right 7 cols: Petition Preview, Edit, Export, and Human Approval */}
        <div className="space-y-5 xl:col-span-7">
          <div className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
              <div className="inline-flex rounded-lg border border-slate-800 bg-[#070D18] p-1">
                <button
                  type="button"
                  onClick={() => setViewTab('preview')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    viewTab === 'preview'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview Document
                </button>
                <button
                  type="button"
                  onClick={() => setViewTab('edit')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    viewTab === 'edit'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Petition
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyText}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#091120] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy Text'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
              </div>
            </div>

            {viewTab === 'preview' ? (
              <div className="mt-5 space-y-4 rounded-lg border border-slate-800 bg-[#070D18] p-6 text-sm leading-relaxed text-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 text-xs text-slate-400">
                  <span>Language: {petition.language}</span>
                  <span>{petition.generatedAt}</span>
                </div>

                <div>
                  <div className="text-xs font-semibold text-cyan-400">To (Recipient Department)</div>
                  <p className="mt-1 font-medium text-slate-100">{petition.recipientDepartment}</p>
                </div>

                <div>
                  <div className="text-xs font-semibold text-cyan-400">Subject</div>
                  <p className="mt-1 font-semibold text-slate-50">{petition.subject}</p>
                </div>

                <div className="grid gap-4 border-t border-slate-800/80 pt-4">
                  <div>
                    <div className="text-xs font-medium text-slate-400">1. Location Details</div>
                    <p className="mt-1 text-xs text-slate-200">{petition.locationDetails}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-400">2. Disaster Situation</div>
                    <p className="mt-1 text-xs text-slate-200 whitespace-pre-line">{petition.disasterSituation}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-400">3. Evidence-Based Damage Assessment</div>
                    <p className="mt-1 text-xs text-slate-200 whitespace-pre-line">
                      {petition.evidenceBasedAssessment}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-400">4. Public Needs</div>
                    <p className="mt-1 text-xs text-slate-200 whitespace-pre-line">{petition.publicNeeds}</p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-400">5. Requested Government Action</div>
                    <p className="mt-1 text-xs text-slate-200 whitespace-pre-line">
                      {petition.requestedGovernmentAction}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-400">6. Long-Term Preventive Measures</div>
                    <p className="mt-1 text-xs text-slate-200 whitespace-pre-line">
                      {petition.longTermPreventiveMeasures}
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
                  {petition.provenanceNote}
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3.5">
                {(
                  [
                    ['recipientDepartment', 'Recipient Department', 2],
                    ['subject', 'Subject', 2],
                    ['locationDetails', 'Location Details', 2],
                    ['disasterSituation', 'Disaster Situation', 3],
                    ['evidenceBasedAssessment', 'Evidence-Based Damage Assessment', 3],
                    ['publicNeeds', 'Public Needs', 3],
                    ['requestedGovernmentAction', 'Requested Government Action', 4],
                    ['longTermPreventiveMeasures', 'Long-Term Preventive Measures', 3],
                  ] as const
                ).map(([field, label, rows]) => (
                  <div key={field}>
                    <label className="block text-xs font-medium text-slate-300">{label}</label>
                    <textarea
                      rows={rows}
                      value={petition[field]}
                      onChange={(e) => setPetition({ ...petition, [field]: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mandatory Human Approval Gate */}
          <form
            onSubmit={handleRecordApproval}
            className="space-y-4 rounded-xl border border-slate-800/90 bg-[#0D1626] p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-50">
                  Human Verification &amp; Approval Gate
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Petitions are never transmitted automatically. An authorized human operator must verify all facts and record approval before exporting for official portal submission.
                </p>
              </div>
              <ShieldCheck className="h-5 w-5 text-cyan-400 shrink-0" />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Reviewing Officer / Operator Name
                </label>
                <input
                  type="text"
                  required
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Enter full name"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Role / Designation
                </label>
                <input
                  type="text"
                  required
                  value={reviewerDesignation}
                  onChange={(e) => setReviewerDesignation(e.target.value)}
                  placeholder="e.g., GIS Duty Officer"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={humanVerified}
                onChange={(e) => setHumanVerified(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-[#070D18] accent-cyan-500"
              />
              <span>
                I confirm that I have reviewed the location details, damage evidence, and recipient authority, and understand DISHA does not claim direct submission to government portals without an authorised API integration.
              </span>
            </label>

            <button
              type="submit"
              disabled={!humanVerified || !reviewerName.trim() || !reviewerDesignation.trim() || isApproving}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              {isApproving ? 'Recording Approval...' : 'Approve & Save to Verified Registry'}
            </button>

            {approvalSuccess && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" />
                <span>{approvalSuccess}</span>
              </div>
            )}

            {approvedPetitions.length > 0 && (
              <div className="border-t border-slate-800/80 pt-3">
                <div className="mb-2 text-xs font-medium text-slate-400">
                  Verified Petition Registry ({approvedPetitions.length})
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {approvedPetitions.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-lg border border-slate-800 bg-[#070D18] p-3 text-xs"
                    >
                      <div className="font-semibold text-slate-100">{rec.petition.subject}</div>
                      <div className="mt-1 text-slate-400">
                        Verified by {rec.reviewerName} ({rec.reviewerDesignation}) · {rec.approvedAt} ·{' '}
                        <span className="text-emerald-400">{rec.submissionState}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
