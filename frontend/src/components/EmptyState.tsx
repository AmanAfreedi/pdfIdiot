import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Bold,
  Check,
  Eraser,
  Eye,
  FilePlus2,
  FileText,
  FormInput,
  Italic,
  ShieldCheck,
  Type,
  Upload,
  UploadCloud,
} from 'lucide-react';
import {
  GlassActionButton,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassTabs,
} from '@/components/liquid-glass';

interface EmptyStateProps {
  loading: boolean;
  error: string | null;
  onUploadFile: (file: File) => void;
  onCreateBlank: () => Promise<void>;
  onLoadSample: () => Promise<void>;
}

const DEMO_COLORS = ['#1D1D1F', '#007AFF', '#34C759', '#FF9500', '#FF3B30'];

const DROP_TAGS = [
  { label: 'Exact Fonts', dot: 'bg-[#30D158]' },
  { label: 'Images', dot: 'bg-[#64D2FF]' },
  { label: 'Forms', dot: 'bg-[#FF9F0A]' },
  { label: 'True Redact', dot: 'bg-[#FF453A]' },
];

export const EmptyState: React.FC<EmptyStateProps> = ({
  loading,
  error,
  onUploadFile,
  onCreateBlank,
  onLoadSample,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  // Live interactive mini-PDF sandbox state
  const [demoTitle, setDemoTitle] = useState('Northstar Brief');
  const [demoBold, setDemoBold] = useState(true);
  const [demoItalic, setDemoItalic] = useState(false);
  const [demoColor, setDemoColor] = useState('#007AFF');
  const [demoRedact, setDemoRedact] = useState(false);
  const [demoFontMode, setDemoFontMode] = useState<'exact' | 'subset' | 'fallback'>('exact');

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const handleZoneMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  const fontBadgeTone =
    demoFontMode === 'exact'
      ? 'bg-[#30D158]/20 text-[#1A7F37] border-[#30D158]/40'
      : demoFontMode === 'subset'
        ? 'bg-[#FF9F0A]/20 text-[#9A5100] border-[#FF9F0A]/40'
        : 'bg-[#FF453A]/18 text-[#C81E1E] border-[#FF453A]/35';

  return (
    <div className="min-h-screen frost-canvas relative overflow-x-hidden flex flex-col text-white">
      {/* Rich atmospheric alpine-sky & organic foliage backdrop so clear Liquid Glass blur & refraction match the reference */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <svg
          className="absolute inset-0 w-full h-full object-cover"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6D7F92" />
              <stop offset="35%" stopColor="#8597A9" />
              <stop offset="62%" stopColor="#46586C" />
              <stop offset="100%" stopColor="#171C22" />
            </linearGradient>
            <radialGradient id="cloudA" cx="30%" cy="22%" r="36%">
              <stop offset="0%" stopColor="#DCE6F2" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#A5B5C7" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#5D6E80" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="cloudB" cx="76%" cy="20%" r="34%">
              <stop offset="0%" stopColor="#CBD9EA" stopOpacity="0.68" />
              <stop offset="55%" stopColor="#7A93AE" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#3B4D61" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="lake" cx="62%" cy="68%" r="42%">
              <stop offset="0%" stopColor="#6CA6DF" stopOpacity="0.55" />
              <stop offset="48%" stopColor="#3E678E" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#1B2632" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="sunWarm" cx="20%" cy="74%" r="30%">
              <stop offset="0%" stopColor="#B89B78" stopOpacity="0.42" />
              <stop offset="60%" stopColor="#6B5846" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#1D2229" stopOpacity="0" />
            </radialGradient>
            <filter id="softBlur">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>
          <rect width="1440" height="900" fill="url(#sky)" />
          <rect width="1440" height="900" fill="url(#cloudA)" />
          <rect width="1440" height="900" fill="url(#cloudB)" />
          <rect width="1440" height="900" fill="url(#lake)" />
          <rect width="1440" height="900" fill="url(#sunWarm)" />

          {/* Soft organic misty clouds */}
          <g filter="url(#softBlur)" opacity="0.55">
            <ellipse cx="260" cy="180" rx="260" ry="70" fill="#E3ECF5" />
            <ellipse cx="520" cy="240" rx="220" ry="52" fill="#C4D3E3" />
            <ellipse cx="1080" cy="190" rx="300" ry="68" fill="#D2E0EE" />
            <ellipse cx="860" cy="310" rx="210" ry="44" fill="#9BB0C5" />
          </g>

          {/* Distant mountain silhouettes */}
          <path
            d="M0 540 L180 420 L340 490 L560 360 L760 470 L980 390 L1180 460 L1440 370 L1440 900 L0 900 Z"
            fill="#2E3B49"
            opacity="0.72"
            filter="url(#softBlur)"
          />
          <path
            d="M0 610 L210 500 L420 580 L680 480 L920 560 L1210 495 L1440 550 L1440 900 L0 900 Z"
            fill="#222C36"
            opacity="0.82"
          />

          {/* Lake mirror highlights that refract visibly through the glass cards */}
          <g opacity="0.5" filter="url(#softBlur)">
            <ellipse cx="960" cy="640" rx="320" ry="26" fill="#8CC4FF" />
            <ellipse cx="780" cy="705" rx="260" ry="18" fill="#A3D1FF" />
            <ellipse cx="1100" cy="760" rx="210" ry="16" fill="#C9E3FF" />
            <ellipse cx="320" cy="720" rx="220" ry="22" fill="#D8BFA2" opacity="0.5" />
          </g>

          {/* Crisp organic evergreen silhouettes behind glass edges (creates iconic Liquid Glass refraction contrast) */}
          <g fill="#12181E" opacity="0.78">
            <path d="M90 900 L145 640 L185 710 L210 560 L260 720 L295 660 L330 900 Z" />
            <path d="M980 900 L1030 620 L1070 690 L1115 520 L1160 675 L1200 590 L1245 730 L1285 640 L1340 900 Z" />
            <path d="M1260 540 Q1320 340 1390 220 Q1370 360 1440 310 L1440 600 Z" opacity="0.58" />
            <path d="M0 320 Q110 260 180 140 Q160 280 240 290 Q120 340 0 430 Z" opacity="0.48" />
          </g>
        </svg>
        {/* Subtle readability scrim */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/35" />
      </div>

      {/* Clear Liquid Glass Floating Pill Navbar */}
      <header className="sticky top-0 z-30 px-4 sm:px-8 pt-4">
        <nav
          aria-label="Primary"
          className="max-w-5xl mx-auto h-[54px] frost-glass-strong ios-sheen rounded-full pl-2.5 pr-2 flex items-center justify-between gap-4 animate-fade-up"
        >
          {/* Left: Crisp white circle with iOS blue icon (Bluetooth-style active badge) */}
          <a href="#top" className="relative z-10 flex items-center gap-2.5 shrink-0 pl-1">
            <span className="w-8 h-8 rounded-full bg-white text-[#007AFF] flex items-center justify-center shadow-[0_3px_12px_rgba(0,0,0,0.22)]">
              <FileText className="w-4 h-4" />
            </span>
            <span className="font-heading font-semibold text-[15px] tracking-[-0.02em] text-white frost-text-shadow">
              PDF Studio
            </span>
          </a>

          {/* Center: Clean minimal navigation links */}
          <div className="relative z-10 hidden md:flex items-center gap-1 text-[13px] font-medium text-white/80 frost-text-shadow">
            <a
              href="#preview"
              className="px-3.5 py-1.5 rounded-full hover:bg-white/15 hover:text-white transition-colors"
            >
              Preview
            </a>
            <a
              href="#features"
              className="px-3.5 py-1.5 rounded-full hover:bg-white/15 hover:text-white transition-colors"
            >
              Capabilities
            </a>
            <button
              type="button"
              onClick={onCreateBlank}
              className="px-3.5 py-1.5 rounded-full hover:bg-white/15 hover:text-white transition-colors"
            >
              New Blank
            </button>
          </div>

          {/* Right: Clear Glass Upload + iOS Blue Open Demo Pill */}
          <div className="relative z-10 flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => inputRef.current?.click()}
              className="frost-pill h-9 px-3.5 rounded-full text-[12.5px] font-medium text-white frost-text-shadow inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5 text-[#64D2FF]" />
              <span className="hidden sm:inline">Upload</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onLoadSample}
              className="ios-blue-pill h-9 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <span>Open Demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </nav>
      </header>

      {/* Main Split Hero */}
      <main
        id="top"
        className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-12 sm:py-16 flex flex-col justify-center"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-2 frost-pill rounded-full px-3.5 py-1 text-[11px] font-medium text-white/90 frost-text-shadow mb-5">
                <span className="w-2 h-2 rounded-full bg-[#30D158] shadow-[0_0_8px_rgba(48,209,88,0.85)]" />
                Local-first · Exact Embedded Fonts
              </div>

              <h1 className="font-heading text-4xl sm:text-[52px] font-semibold leading-[1.05] tracking-[-0.035em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)] mb-4">
                Edit every detail.
                <span className="block bg-gradient-to-r from-[#8CD0FF] via-[#64D2FF] to-[#B6F0FF] bg-clip-text text-transparent">
                  Right inside your PDF.
                </span>
              </h1>
              <p className="text-[15.5px] text-white/82 leading-relaxed max-w-[470px] frost-text-shadow">
                Open any PDF to edit text live in its real embedded font, replace images, draw
                shapes, fill forms, and export a crisp, valid document.
              </p>
            </div>

            {/* Ultra-Clear Optical Liquid Glass Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onMouseMove={handleZoneMove}
              onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
              className={`animate-fade-up delay-75 relative overflow-hidden frost-glass-strong ios-sheen rounded-[32px] p-8 text-center transition-all duration-300 ${
                dragging ? 'scale-[1.015] ring-2 ring-[#64D2FF]/70' : 'frost-card-hover'
              }`}
            >
              {/* Soft specular pointer spotlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: spot.active || dragging ? 1 : 0,
                  background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(255, 255, 255, 0.28), rgba(100, 210, 255, 0.12) 45%, transparent 74%)`,
                }}
              />

              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadFile(file);
                  e.target.value = '';
                }}
              />

              <div className="relative z-10 flex flex-col items-center">
                <div className="relative mb-4">
                  <div className="animate-pulse-ring absolute inset-0 rounded-full bg-white/35" />
                  <div className="relative w-14 h-14 rounded-full bg-white text-[#007AFF] flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                </div>
                <p className="font-heading text-[16px] font-semibold text-white frost-text-shadow mb-1">
                  {loading
                    ? 'Extracting fonts & preparing pages...'
                    : dragging
                      ? 'Release to open your PDF'
                      : 'Drop your PDF here'}
                </p>
                <p className="text-xs text-white/70 frost-text-shadow mb-5">
                  Up to 50 MB · Password-protected PDFs supported
                </p>

                {/* Clear Refractive Glass Upload PDF Button */}
                <GlassButton
                  material="tinted"
                  size="lg"
                  className="ios-blue-tint-glass font-semibold mb-4"
                  icon={<Upload />}
                  iconPosition="start"
                  disabled={loading}
                  onClick={() => inputRef.current?.click()}
                >
                  Upload PDF
                </GlassButton>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {DROP_TAGS.map((tag) => (
                    <span
                      key={tag.label}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/24 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-medium text-white/90 frost-text-shadow"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${tag.dot}`} />
                      {tag.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-[#FF453A]/20 backdrop-blur-xl border border-[#FF453A]/40 px-4 py-2.5 text-sm text-white frost-text-shadow">
                {error}
              </div>
            )}

            {/* Action Row */}
            <div className="animate-fade-up delay-150 flex flex-wrap items-center gap-3">
              <GlassActionButton
                material="tinted"
                size="lg"
                className="bg-[#0A84FF] text-white shadow-[0_8px_22px_-6px_rgba(10,132,255,0.6)]"
                pendingLabel="Opening"
                successLabel="Ready"
                errorLabel="Retry"
                resetAfter={1600}
                onAction={onLoadSample}
              >
                Try Sample PDF
              </GlassActionButton>

              <GlassButton
                material="tinted"
                size="lg"
                className="frost-pill text-white"
                icon={<FilePlus2 className="text-[#64D2FF]" />}
                iconPosition="start"
                disabled={loading}
                onClick={onCreateBlank}
              >
                Create Blank PDF
              </GlassButton>
            </div>
          </div>

          {/* Right Column: Live Interactive Mini-PDF Sandbox inside Clear Liquid Glass */}
          <div id="preview" className="lg:col-span-6 animate-fade-up delay-225">
            <div className="relative animate-float-gentle">
              <div className="relative frost-glass-strong ios-sheen rounded-[32px] p-4 sm:p-5">
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-white/16">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
                    <span className="ml-2 text-[11.5px] font-medium text-white/85 frost-text-shadow">
                      Live Preview
                    </span>
                  </div>

                  <GlassTabs
                    aria-label="Font mode preview"
                    size="sm"
                    surface="liquid"
                    highlightClassName="bg-white text-[#1D1D1F]"
                    className="bg-white/12 text-white/90"
                    value={demoFontMode}
                    onValueChange={(v) => setDemoFontMode(v)}
                    options={[
                      { value: 'exact', label: 'Exact' },
                      { value: 'subset', label: 'Subset' },
                      { value: 'fallback', label: 'Fallback' },
                    ]}
                  />
                </div>

                {/* Crisp opaque white mini-PDF sheet */}
                <div className="relative z-10 bg-white/96 rounded-2xl shadow-[0_18px_38px_-12px_rgba(0,0,0,0.42)] border border-white/90 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-medium text-[#8E8E93] block mb-1">
                        Click headline to edit live
                      </span>
                      <input
                        type="text"
                        value={demoTitle}
                        onChange={(e) => setDemoTitle(e.target.value)}
                        aria-label="Interactive demo PDF headline"
                        style={{
                          color: demoColor,
                          fontWeight: demoBold ? 600 : 400,
                          fontStyle: demoItalic ? 'italic' : 'normal',
                        }}
                        className="w-full text-xl rounded-lg px-2 py-1 -mx-2 bg-[#F2F6FC] hover:bg-[#E8F0FC] focus:bg-white ring-1 ring-black/8 focus:ring-2 focus:ring-[#007AFF]/45 outline-none transition-all"
                      />
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${fontBadgeTone}`}>
                      {demoFontMode}
                    </span>
                  </div>

                  {/* Interactive toolbar */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-black/[0.06]">
                    <GlassButtonGroup
                      aria-label="Demo text formatting"
                      size="sm"
                      material="tinted"
                      className="bg-[#F2F6FC] text-[#1D1D1F] border border-black/[0.06]"
                    >
                      <GlassButtonGroupItem
                        aria-label="Toggle Bold"
                        onClick={() => setDemoBold((b) => !b)}
                        className={demoBold ? '!bg-[#007AFF] !text-white' : ''}
                      >
                        <Bold />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label="Toggle Italic"
                        onClick={() => setDemoItalic((i) => !i)}
                        className={demoItalic ? '!bg-[#007AFF] !text-white' : ''}
                      >
                        <Italic />
                      </GlassButtonGroupItem>
                    </GlassButtonGroup>

                    <div className="flex items-center gap-1.5">
                      {DEMO_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Set color ${c}`}
                          onClick={() => setDemoColor(c)}
                          style={{ backgroundColor: c }}
                          className={`w-5 h-5 rounded-full transition-transform shadow-xs ${
                            demoColor === c
                              ? 'scale-125 ring-2 ring-offset-2 ring-[#007AFF]'
                              : 'hover:scale-110'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Interactive Redact Demo Row */}
                  <div className="rounded-xl bg-[#F4F7FC] border border-black/[0.06] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] font-medium uppercase tracking-wider text-[#8E8E93] mb-0.5">
                        Account Reference
                      </div>
                      <div
                        className={`inline-block font-mono text-xs font-semibold px-2 py-0.5 rounded transition-all duration-300 ${
                          demoRedact
                            ? 'true-redact-hatch text-transparent select-none'
                            : 'bg-white border border-black/[0.08] text-[#1D1D1F]'
                        }`}
                      >
                        ACC-9482-NORTHSTAR
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoRedact((r) => !r)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium border transition-all ${
                        demoRedact
                          ? 'bg-[#FF3B30] text-white border-[#FF3B30] shadow-[0_4px_12px_-2px_rgba(255,59,48,0.45)]'
                          : 'bg-white text-[#1D1D1F] border-black/10 hover:border-[#FF3B30]/40 hover:text-[#FF3B30]'
                      }`}
                    >
                      {demoRedact ? <Check className="w-3 h-3" /> : <Eraser className="w-3 h-3" />}
                      {demoRedact ? 'Redacted' : 'True Redact'}
                    </button>
                  </div>

                  <p className="text-[11px] text-[#636366] flex items-center justify-between">
                    <span>Real PDF text · Editable inline · Preserves layout</span>
                    <span className="font-semibold text-[#1A7F37]">100% local</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clear Liquid Glass Capability Tiles — styled like Control Center round-square tiles */}
        <section id="features" className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-300">
          {[
            {
              icon: <Type className="w-4 h-4 text-[#007AFF]" />,
              title: 'Real Embedded Fonts',
              desc: 'Extracts PDF fonts live with subset detection & smart fallback.',
            },
            {
              icon: <ShieldCheck className="w-4 h-4 text-[#FF3B30]" />,
              title: 'True Redaction',
              desc: 'Permanently strips text, images, widgets, and notes on export.',
            },
            {
              icon: <FormInput className="w-4 h-4 text-[#0099CC]" />,
              title: 'Forms, Links & Notes',
              desc: 'Edit AcroForm fields, sticky notes, highlights, and URI links.',
            },
            {
              icon: <Eye className="w-4 h-4 text-[#28A745]" />,
              title: 'Preview Final PDF',
              desc: 'Inspect the actual PyMuPDF output before downloading.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="frost-glass ios-sheen frost-card-hover rounded-[24px] p-4 flex flex-col gap-2.5"
            >
              <div className="relative z-10 w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.22)]">
                {feat.icon}
              </div>
              <h3 className="relative z-10 font-heading text-[13.5px] font-semibold text-white frost-text-shadow">
                {feat.title}
              </h3>
              <p className="relative z-10 text-[12px] text-white/75 leading-snug frost-text-shadow">
                {feat.desc}
              </p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
