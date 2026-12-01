import {
  AlertTriangle,
  Eye,
  FileVideo,
  Layers,
  MapPin,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type {
  AffectedAreaRecord,
  BoundingBoxDetection,
  DetectionCategory,
  DisasterScenario,
  ImageryAnalysisResult,
  SensorMode,
} from '../types/disha';
import { extractGpsFromImageFile } from '../utils/exifGps';
import { safeFetchJson } from '../utils/safeFetchJson';
import { SeverityBar } from './SeverityBar';

interface ImageryAnalysisProps {
  scenario: DisasterScenario;
  analysis: ImageryAnalysisResult;
  onAnalysisUpdate: (next: ImageryAnalysisResult) => void;
  onPinToMap: (analysis: ImageryAnalysisResult) => void;
  onSendToAgents: () => void;
  onIdentifyAffectedArea: (area: AffectedAreaRecord) => Promise<void>;
}

const ALL_DETECTION_CATEGORIES: DetectionCategory[] = [
  'Flooded Zone',
  'Damaged Building',
  'Blocked Road',
  'Bridge / Infrastructure',
  'Vehicle',
  'People',
  'Landslide Area',
];

const CATEGORY_COLORS: Record<DetectionCategory, { stroke: string; bg: string; text: string }> = {
  'Flooded Zone': { stroke: '#06b6d4', bg: 'rgba(6, 182, 212, 0.16)', text: '#67e8f9' },
  'Damaged Building': { stroke: '#f97316', bg: 'rgba(249, 115, 22, 0.18)', text: '#fdba74' },
  'Blocked Road': { stroke: '#ef4444', bg: 'rgba(239, 68, 68, 0.18)', text: '#fca5a5' },
  'Bridge / Infrastructure': { stroke: '#eab308', bg: 'rgba(234, 179, 8, 0.16)', text: '#fde047' },
  Vehicle: { stroke: '#3b82f6', bg: 'rgba(59, 130, 246, 0.18)', text: '#93c5fd' },
  People: { stroke: '#10b981', bg: 'rgba(16, 185, 129, 0.20)', text: '#6ee7b7' },
  'Landslide Area': { stroke: '#a855f7', bg: 'rgba(168, 85, 247, 0.18)', text: '#d8b4fe' },
};

async function urlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  const res = await fetch(url);
  const blob = await res.blob();
  const mimeType = blob.type || 'image/jpeg';
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || '';
      resolve({ base64, mimeType });
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function ImageryAnalysis({
  scenario,
  analysis,
  onAnalysisUpdate,
  onPinToMap,
  onSendToAgents,
  onIdentifyAffectedArea,
}: ImageryAnalysisProps) {
  const [sensorMode, setSensorMode] = useState<SensorMode>('Optical');
  const [mediaType, setMediaType] = useState<'satellite-image' | 'drone-image' | 'drone-video'>(
    'satellite-image'
  );
  const [viewMode, setViewMode] = useState<'detections' | 'compare'>('detections');
  const [compareSlider, setCompareSlider] = useState<number>(52);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const [uploadedBase64, setUploadedBase64] = useState<string | null>(null);
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('image/jpeg');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [activeCategories, setActiveCategories] = useState<Set<DetectionCategory>>(
    new Set(ALL_DETECTION_CATEGORIES)
  );
  const [selectedDetection, setSelectedDetection] = useState<BoundingBoxDetection | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [pinConfirmed, setPinConfirmed] = useState(false);
  const [detectedGps, setDetectedGps] = useState<{ latitude: number; longitude: number } | null>(null);
  const [areaSavedMsg, setAreaSavedMsg] = useState<string | null>(null);
  const [isIdentifyingArea, setIsIdentifyingArea] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeAfterImageUrl =
    uploadedPreviewUrl ||
    (sensorMode === 'SAR' ? scenario.imagery.sarUrl : scenario.imagery.afterOpticalUrl);

  const activeBeforeImageUrl = scenario.imagery.beforeOpticalUrl;

  const toggleCategory = (cat: DetectionCategory) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  const handleFileUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
    targetMediaType: 'satellite-image' | 'drone-image' | 'drone-video'
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorBanner(null);
    setPinConfirmed(false);
    setAreaSavedMsg(null);
    setDetectedGps(null);
    setMediaType(targetMediaType);
    setUploadedFileName(file.name);

    if (file.type.startsWith('video/')) {
      const videoUrl = URL.createObjectURL(file);
      setUploadedVideoUrl(videoUrl);
      setUploadedPreviewUrl(null);
      setUploadedBase64(null);
    } else {
      setUploadedVideoUrl(null);
      void extractGpsFromImageFile(file).then((gps) => {
        if (gps) setDetectedGps(gps);
      });
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        setUploadedPreviewUrl(dataUrl);
        setUploadedBase64(dataUrl.split(',')[1] || '');
        setUploadedMimeType(file.type || 'image/jpeg');
      };
      reader.readAsDataURL(file);
    }
  };

  const captureVideoKeyframe = (): { base64: string; mimeType: string; dataUrl: string } | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return null;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    return {
      dataUrl,
      base64: dataUrl.split(',')[1] || '',
      mimeType: 'image/jpeg',
    };
  };

  const handleRunVisionAnalysis = async () => {
    setIsAnalyzing(true);
    setErrorBanner(null);
    setPinConfirmed(false);

    try {
      let base64ToSend = uploadedBase64;
      let mimeToSend = uploadedMimeType;
      let sourceLabel = uploadedFileName || scenario.imagery.afterLabel;

      if (uploadedVideoUrl) {
        const captured = captureVideoKeyframe();
        if (!captured) {
          throw new Error('Play or pause the uploaded drone video briefly so a keyframe can be captured for analysis.');
        }
        base64ToSend = captured.base64;
        mimeToSend = captured.mimeType;
        setUploadedPreviewUrl(captured.dataUrl);
        setViewMode('detections');
      } else if (!base64ToSend) {
        const fetched = await urlToBase64(activeAfterImageUrl);
        base64ToSend = fetched.base64;
        mimeToSend = fetched.mimeType;
        sourceLabel = sensorMode === 'SAR' ? scenario.imagery.sarLabel : scenario.imagery.afterLabel;
      }

      const payload = await safeFetchJson<ImageryAnalysisResult>('/api/analyze-imagery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64ToSend,
          mimeType: mimeToSend,
          sourceName: sourceLabel,
          sensorMode,
          mediaType,
          scenarioContext: `${scenario.name} (${scenario.regionLabel})`,
        }),
      });

      onAnalysisUpdate(payload);
      setSelectedDetection(payload.detections?.[0] || null);
      setViewMode('detections');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to complete Gemini Vision analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleResetDemo = () => {
    setUploadedPreviewUrl(null);
    setUploadedVideoUrl(null);
    setUploadedBase64(null);
    setUploadedFileName(null);
    setErrorBanner(null);
    setPinConfirmed(false);
    setSelectedDetection(null);
    onAnalysisUpdate(scenario.imagery.baselineAnalysis);
  };

  const visibleDetections = analysis.detections.filter((d) => activeCategories.has(d.category));

  return (
    <div className="space-y-6">
      {/* Control Toolbar */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0D1626] p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-50">
              Satellite &amp; Drone Imagery Analysis
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Upload satellite imagery, UAV drone frames, or drone video keyframes for real Gemini Vision detection, or compare synthetic pre/post disaster scenes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Optical vs SAR Toggle */}
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#070D18] p-1">
              <button
                type="button"
                onClick={() => setSensorMode('Optical')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sensorMode === 'Optical'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Optical RGB
              </button>
              <button
                type="button"
                onClick={() => setSensorMode('SAR')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sensorMode === 'SAR'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                SAR Radar
              </button>
            </div>

            {/* Detection Overlay vs Before-After Compare */}
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#070D18] p-1">
              <button
                type="button"
                onClick={() => setViewMode('detections')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'detections'
                    ? 'bg-blue-500/20 text-blue-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Scan className="h-3.5 w-3.5" />
                Detection Boxes
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compare')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'compare'
                    ? 'bg-blue-500/20 text-blue-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Before / After
              </button>
            </div>
          </div>
        </div>

        {/* Upload Buttons + Analyze Action */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => handleFileUpload(e, mediaType)}
            />
            <button
              type="button"
              onClick={() => {
                setMediaType('satellite-image');
                if (fileInputRef.current) {
                  fileInputRef.current.accept = 'image/*';
                  fileInputRef.current.click();
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#091120] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-cyan-400" />
              Upload Satellite Image
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaType('drone-image');
                if (fileInputRef.current) {
                  fileInputRef.current.accept = 'image/*';
                  fileInputRef.current.click();
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#091120] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-blue-400" />
              Upload Drone Image
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaType('drone-video');
                if (fileInputRef.current) {
                  fileInputRef.current.accept = 'video/*';
                  fileInputRef.current.click();
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#091120] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileVideo className="h-3.5 w-3.5 text-orange-400" />
              Upload Drone Video
            </button>

            {uploadedFileName && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 px-3 py-2 text-xs text-slate-400 hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Demo
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={handleRunVisionAnalysis}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isAnalyzing ? 'Analyzing Imagery...' : 'Analyze with Gemini Vision'}
          </button>
        </div>

        {errorBanner && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-orange-500/40 bg-orange-950/30 p-3 text-xs text-orange-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 text-orange-400 shrink-0" />
            <div>
              <div className="font-semibold">Vision Analysis Notice</div>
              <div className="mt-0.5 text-orange-200/90">{errorBanner}</div>
            </div>
          </div>
        )}
      </section>

      {/* Main Viewport + Findings Panel */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 cols: Imagery Viewport */}
        <div className="space-y-4 rounded-xl border border-slate-800/90 bg-[#0D1626] p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <span className="font-semibold text-slate-100">
                {uploadedFileName || (sensorMode === 'SAR' ? scenario.imagery.sarLabel : scenario.imagery.afterLabel)}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={analysis.isDemonstration ? 'text-amber-400' : 'text-cyan-400'}>
                {analysis.provenance}
              </span>
            </div>
            <span className="font-mono text-slate-400 tabular-nums">
              {visibleDetections.length} visible detections
            </span>
          </div>

          {/* Drone Video Preview if uploaded */}
          {uploadedVideoUrl && (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#070D18] p-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Uploaded Drone Video Stream — Seek to target frame and click Analyze with Gemini Vision</span>
                <span className="text-emerald-400">Observed Upload</span>
              </div>
              <video
                ref={videoRef}
                src={uploadedVideoUrl}
                controls
                className="max-h-72 w-full rounded-md bg-black object-contain"
              />
            </div>
          )}

          {/* Detection Overlay Mode OR Before/After Wipe Comparison */}
          {viewMode === 'detections' ? (
            <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-[#070D18]">
              <img
                src={activeAfterImageUrl}
                alt="Analyzed disaster imagery"
                referrerPolicy="no-referrer"
                className="block w-full max-h-[520px] object-contain mx-auto"
              />
              {/* SVG Bounding Box Overlay */}
              <svg
                viewBox="0 0 1000 1000"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {visibleDetections.map((det) => {
                  const [ymin, xmin, ymax, xmax] = det.box;
                  const width = Math.max(20, xmax - xmin);
                  const height = Math.max(20, ymax - ymin);
                  const style = CATEGORY_COLORS[det.category];
                  const isSelected = selectedDetection?.id === det.id;

                  return (
                    <g
                      key={det.id}
                      className="pointer-events-auto cursor-pointer"
                      onClick={() => setSelectedDetection(det)}
                    >
                      <rect
                        x={xmin}
                        y={ymin}
                        width={width}
                        height={height}
                        fill={style.bg}
                        stroke={style.stroke}
                        strokeWidth={isSelected ? 5 : 3}
                        strokeDasharray={det.provenance === 'Simulated Demo' ? '10 6' : undefined}
                      />
                      <rect
                        x={xmin}
                        y={Math.max(0, ymin - 26)}
                        width={Math.min(340, Math.max(150, det.label.length * 8.5 + 56))}
                        height={24}
                        fill="#070D18"
                        fillOpacity={0.88}
                        stroke={style.stroke}
                        strokeWidth={1.5}
                      />
                      <text
                        x={xmin + 8}
                        y={Math.max(16, ymin - 9)}
                        fill={style.text}
                        fontSize="16"
                        fontWeight="600"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {det.label} ({Math.round(det.confidence * 100)}%)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative h-[420px] overflow-hidden rounded-lg border border-slate-800 bg-[#070D18] select-none">
                <img
                  src={activeAfterImageUrl}
                  alt="Post-disaster scene"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - compareSlider}% 0 0)` }}
                >
                  <img
                    src={activeBeforeImageUrl}
                    alt="Pre-disaster baseline"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-cyan-400"
                  style={{ left: `${compareSlider}%` }}
                />
                <div className="pointer-events-none absolute left-3 top-3 rounded bg-[#070D18]/85 px-2.5 py-1 text-xs font-medium text-slate-100">
                  Before: {scenario.imagery.beforeLabel}
                </div>
                <div className="pointer-events-none absolute right-3 top-3 rounded bg-[#070D18]/85 px-2.5 py-1 text-xs font-medium text-cyan-300">
                  After: {uploadedFileName || (sensorMode === 'SAR' ? 'SAR Radar Mask' : 'Post-Disaster Scene')}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400 whitespace-nowrap">Before</span>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={compareSlider}
                  onChange={(e) => setCompareSlider(Number(e.target.value))}
                  aria-label="Before and after comparison slider"
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <span className="text-xs text-slate-400 whitespace-nowrap">After</span>
              </div>
            </div>
          )}

          {/* Category Filter Chips (Interactive Buttons) */}
          <div className="space-y-2 pt-1">
            <div className="text-xs font-medium text-slate-400">Filter Detected Hazard Classes</div>
            <div className="flex flex-wrap gap-2">
              {ALL_DETECTION_CATEGORIES.map((category) => {
                const active = activeCategories.has(category);
                const count = analysis.detections.filter((d) => d.category === category).length;
                const colors = CATEGORY_COLORS[category];
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => toggleCategory(category)}
                    className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-slate-700 bg-[#091120] text-slate-100'
                        : 'border-slate-800/70 bg-[#070D18] text-slate-500'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: active ? colors.stroke : '#334155' }}
                    />
                    <span>{category}</span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 4 cols: Structured Assessment & Selected Box */}
        <div className="flex flex-col justify-between space-y-5 rounded-xl border border-slate-800/90 bg-[#0D1626] p-5 lg:col-span-4">
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-50">
                  Visual Assessment Report
                </h2>
                <span className="text-xs text-slate-400">{analysis.analyzedAt}</span>
              </div>
              <div className="mt-3">
                <SeverityBar level={analysis.overallSeverity} compact />
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-800/80 pt-3 text-xs">
              <div>
                <div className="font-medium text-slate-400">Situation Summary</div>
                <p className="mt-1 leading-relaxed text-slate-200">{analysis.summary}</p>
              </div>
              <div>
                <div className="font-medium text-slate-400">Infrastructure Impact</div>
                <p className="mt-1 leading-relaxed text-slate-300">
                  {analysis.affectedInfrastructureSummary}
                </p>
              </div>
              <div>
                <div className="font-medium text-slate-400">Exposed Persons / Rescue Signals</div>
                <p className="mt-1 leading-relaxed text-slate-300">
                  {analysis.estimatedPeopleVisibleOrAtRisk}
                </p>
              </div>
              <div>
                <div className="font-medium text-slate-400">Immediate Recommended Action</div>
                <p className="mt-1 leading-relaxed text-cyan-200">
                  {analysis.recommendedImmediateAction}
                </p>
              </div>
            </div>

            {/* Detection List */}
            <div className="space-y-2 border-t border-slate-800/80 pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">Detected Objects</span>
                <span className="text-slate-500">Click row to inspect</span>
              </div>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {visibleDetections.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-[#070D18] p-3 text-xs text-slate-400">
                    No detections match the active hazard class filters.
                  </div>
                ) : (
                  visibleDetections.map((det) => {
                    const selected = selectedDetection?.id === det.id;
                    const color = CATEGORY_COLORS[det.category];
                    return (
                      <button
                        key={det.id}
                        type="button"
                        onClick={() => setSelectedDetection(det)}
                        className={`w-full rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-cyan-500/60 bg-[#091426]'
                            : 'border-slate-800/80 bg-[#091120] hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-100 truncate">{det.label}</span>
                          <span className="font-mono text-[11px] tabular-nums" style={{ color: color.text }}>
                            {Math.round(det.confidence * 100)}%
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                          <span>{det.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{det.severity}</span>
                          <span aria-hidden="true">·</span>
                          <span>{det.provenance}</span>
                        </div>
                        {selected && (
                          <p className="mt-2 border-t border-slate-800 pt-2 text-xs leading-relaxed text-slate-300">
                            {det.description}
                          </p>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Downstream Handoff Actions */}
          <div className="space-y-2 border-t border-slate-800/80 pt-4">
            {uploadedFileName && (
              <div className="rounded-lg border border-slate-800 bg-[#070D18] px-3 py-2 text-[11px] text-slate-300">
                {detectedGps
                  ? `EXIF GPS Found: ${detectedGps.latitude.toFixed(5)}, ${detectedGps.longitude.toFixed(5)}`
                  : 'No EXIF GPS metadata in upload — area identification will mark Unverified unless geotagged.'}
              </div>
            )}

            <button
              type="button"
              disabled={isIdentifyingArea}
              onClick={async () => {
                setIsIdentifyingArea(true);
                setAreaSavedMsg(null);
                try {
                  let locationName = 'Unverified Location';
                  let villageOrLocality = 'Unverified';
                  let townOrCity = 'Unverified';
                  let district = 'Unverified District';
                  let state = 'Unverified State';
                  let locationVerification: AffectedAreaRecord['locationVerification'] = 'Unverified Location';
                  let sourceBasis = `Imagery: ${analysis.sourceName} (No GPS metadata — marked Unverified)`;

                  if (detectedGps) {
                    const geo = await safeFetchJson<{
                      verified?: boolean;
                      locationName?: string;
                      villageOrLocality?: string;
                      townOrCity?: string;
                      district?: string;
                      state?: string;
                      displayName?: string;
                    }>('/api/geocode/reverse', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(detectedGps),
                    });
                    locationName = geo.locationName || 'Unverified Location';
                    villageOrLocality = geo.villageOrLocality || 'Unverified';
                    townOrCity = geo.townOrCity || 'Unverified';
                    district = geo.district || 'Unverified District';
                    state = geo.state || 'Unverified State';
                    locationVerification = geo.verified
                      ? 'Verified via Reverse Geocode'
                      : 'Unverified Location';
                    sourceBasis = `EXIF GPS + OSM Reverse Geocode (${geo.displayName || 'Unresolved'})`;
                  }

                  const topCategories = Array.from(
                    new Set(analysis.detections.map((d) => d.category))
                  )
                    .slice(0, 2)
                    .join(' & ');

                  await onIdentifyAffectedArea({
                    id: `img-area-${Date.now()}`,
                    locationName,
                    villageOrLocality,
                    townOrCity,
                    district,
                    state,
                    disasterType: scenario.disasterType,
                    damageCategory: topCategories || 'Infrastructure & Settlement Damage',
                    severity: analysis.overallSeverity,
                    latitude: detectedGps ? detectedGps.latitude : null,
                    longitude: detectedGps ? detectedGps.longitude : null,
                    lastUpdated: new Date().toLocaleString('en-IN'),
                    damageVerification: analysis.isDemonstration
                      ? 'Synthetic Demo'
                      : 'AI-Estimated Damage',
                    locationVerification,
                    sourceBasis,
                    evidenceNotes: analysis.summary,
                    scenarioId: scenario.id,
                  });
                  setAreaSavedMsg(
                    detectedGps
                      ? `Logged "${locationName}" to Affected Areas`
                      : 'Logged as Unverified Location in Affected Areas'
                  );
                } finally {
                  setIsIdentifyingArea(false);
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/25 disabled:opacity-50 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              {isIdentifyingArea
                ? 'Identifying Location...'
                : areaSavedMsg || 'Identify Geographical Affected Area'}
            </button>

            <button
              type="button"
              onClick={() => {
                onPinToMap(analysis);
                setPinConfirmed(true);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#091120] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-cyan-400" />
              {pinConfirmed ? 'Pinned to GIS Map' : 'Pin Findings to GIS Situation Map'}
            </button>
            <button
              type="button"
              onClick={onSendToAgents}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              Send Evidence to 5-Agent Pipeline
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
