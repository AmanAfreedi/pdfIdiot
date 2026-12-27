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
  { label: 'Exact Fonts', dot: 'bg-[#34C759]' },
  { label: 'Images', dot: 'bg-[#007AFF]' },
  { label: 'Forms', dot: 'bg-[#FF9500]' },
  { label: 'True Redact', dot: 'bg-[#FF3B30]' },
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
      ? 'bg-[#34C759]/14 text-[#1A7F37] border-[#34C759]/30'
      : demoFontMode === 'subset'
        ? 'bg-[#FF9500]/14 text-[#B25E00] border-[#FF9500]/30'
        : 'bg-[#FF3B30]/12 text-[#C81E1E] border-[#FF3B30]/28';

  return (
    <div className="min-h-screen frost-canvas relative overflow-x-hidden flex flex-col text-[#1D1D1F]">
      {/* Luminous iOS ambient color pools behind glass layers so blur & refraction pop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="animate-drift-slow absolute -top-24 left-[8%] w-[420px] h-[420px] rounded-full opacity-55"
          style={{ background: 'radial-gradient(circle, rgba(0,122,255,0.42) 0%, rgba(50,173,230,0.16) 48%, transparent 72%)' }}
        />
        <div
          className="animate-drift-slow absolute top-[6%] right-[4%] w-[460px] h-[460px] rounded-full opacity-50"
          style={{
            animationDelay: '-6s',
            background: 'radial-gradient(circle, rgba(50,173,230,0.45) 0%, rgba(52,199,89,0.20) 52%, transparent 74%)',
          }}
        />
        <div
          className="animate-drift-slow absolute bottom-[-8%] left-[12%] w-[440px] h-[440px] rounded-full opacity-45"
          style={{
            animationDelay: '-10s',
            background: 'radial-gradient(circle, rgba(255,149,0,0.34) 0%, rgba(255,59,48,0.14) 50%, transparent 74%)',
          }}
        />
        <div
          className="animate-drift-slow absolute bottom-[4%] right-[14%] w-[400px] h-[400px] rounded-full opacity-45"
          style={{
            animationDelay: '-3s',
            background: 'radial-gradient(circle, rgba(52,199,89,0.34) 0%, rgba(0,163,163,0.16) 52%, transparent 74%)',
          }}
        />
      </div>

      {/* Redesigned Authentic iOS Liquid Glass Floating Navbar */}
      <header className="sticky top-0 z-30 px-4 sm:px-8 pt-4">
        <nav
          aria-label="Primary"
          className="max-w-5xl mx-auto h-[54px] frost-glass-strong ios-sheen rounded-full pl-2.5 pr-2 flex items-center justify-between gap-4 animate-fade-up"
        >
          {/* Left: Gradient Apple-style Brand Mark + Wordmark */}
          <a href="#top" className="relative z-10 flex items-center gap-2.5 shrink-0 pl-1">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0A84FF] via-[#32ADE6] to-[#30D1C8] text-white flex items-center justify-center shadow-[0_4px_12px_-2px_rgba(0,122,255,0.45)] ring-1 ring-white/50">
              <FileText className="w-4 h-4" />
            </span>
            <span className="font-heading font-semibold text-[15px] tracking-[-0.02em] text-[#1D1D1F]">
              PDF Studio
            </span>
          </a>

          {/* Center: Clean minimal navigation links */}
          <div className="relative z-10 hidden md:flex items-center gap-1 text-[13px] font-medium text-[#3A3A3C]">
            <a
              href="#preview"
              className="px-3.5 py-1.5 rounded-full hover:bg-white/60 hover:text-[#007AFF] transition-colors"
            >
              Preview
            </a>
            <a
              href="#features"
              className="px-3.5 py-1.5 rounded-full hover:bg-white/60 hover:text-[#007AFF] transition-colors"
            >
              Capabilities
            </a>
            <button
              type="button"
              onClick={onCreateBlank}
              className="px-3.5 py-1.5 rounded-full hover:bg-white/60 hover:text-[#007AFF] transition-colors"
            >
              New Blank
            </button>
          </div>

          {/* Right: Frosted Glass Upload + iOS Blue Open Demo Pill */}
          <div className="relative z-10 flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => inputRef.current?.click()}
              className="frost-pill h-9 px-3.5 rounded-full text-[12.5px] font-medium text-[#007AFF] inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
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
              <div className="inline-flex items-center gap-2 frost-pill rounded-full px-3.5 py-1 text-[11px] font-medium text-[#3A3A3C] mb-5">
                <span className="w-2 h-2 rounded-full bg-[#34C759] shadow-[0_0_8px_rgba(52,199,89,0.75)]" />
                Local-first · Exact Embedded Fonts
              </div>

              <h1 className="font-heading text-4xl sm:text-[52px] font-semibold leading-[1.05] tracking-[-0.035em] text-[#1D1D1F] mb-4">
                Edit every detail.
                <span className="block bg-gradient-to-r from-[#007AFF] via-[#0099CC] to-[#28B463] bg-clip-text text-transparent">
                  Right inside your PDF.
                </span>
              </h1>
              <p className="text-[15.5px] text-[#3A3A3C] leading-relaxed max-w-[470px]">
                Open any PDF to edit text live in its real embedded font, replace images, draw
                shapes, fill forms, and export a crisp, valid document.
              </p>
            </div>

            {/* Authentic iOS Liquid Glass Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onMouseMove={handleZoneMove}
              onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
              className={`animate-fade-up delay-75 relative overflow-hidden frost-glass-strong ios-sheen rounded-[30px] p-8 text-center transition-all duration-300 ${
                dragging ? 'scale-[1.015] ring-2 ring-[#007AFF]/50' : 'frost-card-hover'
              }`}
            >
              {/* Soft sky-blue specular pointer spotlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: spot.active || dragging ? 1 : 0,
                  background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(255, 255, 255, 0.82), rgba(0, 122, 255, 0.14) 45%, transparent 74%)`,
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
                  <div className="animate-pulse-ring absolute inset-0 rounded-2xl bg-[#007AFF]/25" />
                  <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0A84FF]/18 to-[#32ADE6]/22 border border-white/80 backdrop-blur-xl flex items-center justify-center text-[#007AFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_16px_-4px_rgba(0,122,255,0.22)]">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                </div>
                <p className="font-heading text-[16px] font-semibold text-[#1D1D1F] mb-1">
                  {loading
                    ? 'Extracting fonts & preparing pages...'
                    : dragging
                      ? 'Release to open your PDF'
                      : 'Drop your PDF here'}
                </p>
                <p className="text-xs text-[#636366] mb-5">
                  Up to 50 MB · Password-protected PDFs supported
                </p>

                {/* Tinted iOS Glass Upload PDF Button */}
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
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/55 border border-white/75 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-medium text-[#3A3A3C] shadow-xs"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${tag.dot}`} />
                      {tag.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-[#FF3B30]/10 backdrop-blur-xl border border-[#FF3B30]/25 px-4 py-2.5 text-sm text-[#C81E1E]">
                {error}
              </div>
            )}

            {/* Action Row */}
            <div className="animate-fade-up delay-150 flex flex-wrap items-center gap-3">
              <GlassActionButton
                material="tinted"
                size="lg"
                className="bg-[#007AFF] text-white shadow-[0_6px_18px_-4px_rgba(0,122,255,0.45)]"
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
                className="bg-white/60 text-[#1D1D1F] border border-white/80 backdrop-blur-xl shadow-xs"
                icon={<FilePlus2 className="text-[#007AFF]" />}
                iconPosition="start"
                disabled={loading}
                onClick={onCreateBlank}
              >
                Create Blank PDF
              </GlassButton>
            </div>
          </div>

          {/* Right Column: Live Interactive Mini-PDF Sandbox */}
          <div id="preview" className="lg:col-span-6 animate-fade-up delay-225">
            <div className="relative animate-float-gentle">
              <div
                aria-hidden="true"
                className="absolute -inset-3 -rotate-1 rounded-[36px] bg-gradient-to-br from-[#007AFF]/14 via-white/30 to-[#34C759]/14 border border-white/60 backdrop-blur-md"
              />

              <div className="relative frost-glass-strong ios-sheen rounded-[30px] p-4 sm:p-5">
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-black/[0.06]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57] shadow-inner" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E] shadow-inner" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28C840] shadow-inner" />
                    <span className="ml-2 text-[11.5px] font-medium text-[#3A3A3C]">
                      Live Preview
                    </span>
                  </div>

                  <GlassTabs
                    aria-label="Font mode preview"
                    size="sm"
                    surface="liquid"
                    highlightClassName="bg-[#007AFF] text-white"
                    className="bg-black/[0.06] text-[#3A3A3C]"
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
                <div className="relative z-10 bg-white/95 rounded-2xl shadow-[0_14px_34px_-14px_rgba(15,23,42,0.16)] border border-white p-5 space-y-4">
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
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-black/[0.05]">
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
                  <div className="rounded-xl bg-[#F4F7FC] border border-black/[0.05] p-3 flex items-center justify-between gap-3">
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

        {/* iOS Glass Capability Bento with subtle System Color Icons */}
        <section id="features" className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-300">
          {[
            {
              icon: <Type className="w-4 h-4 text-[#007AFF]" />,
              iconBg: 'bg-[#007AFF]/14 border-[#007AFF]/20',
              title: 'Real Embedded Fonts',
              desc: 'Extracts PDF fonts live with subset detection & smart fallback.',
            },
            {
              icon: <ShieldCheck className="w-4 h-4 text-[#FF3B30]" />,
              iconBg: 'bg-[#FF3B30]/12 border-[#FF3B30]/20',
              title: 'True Redaction',
              desc: 'Permanently strips text, images, widgets, and notes on export.',
            },
            {
              icon: <FormInput className="w-4 h-4 text-[#0099CC]" />,
              iconBg: 'bg-[#32ADE6]/16 border-[#32ADE6]/25',
              title: 'Forms, Links & Notes',
              desc: 'Edit AcroForm fields, sticky notes, highlights, and URI links.',
            },
            {
              icon: <Eye className="w-4 h-4 text-[#28A745]" />,
              iconBg: 'bg-[#34C759]/14 border-[#34C759]/22',
              title: 'Preview Final PDF',
              desc: 'Inspect the actual PyMuPDF output before downloading.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="frost-glass ios-sheen frost-card-hover rounded-2xl p-4 flex flex-col gap-2"
            >
              <div className={`relative z-10 w-8 h-8 rounded-xl border flex items-center justify-center backdrop-blur-md ${feat.iconBg}`}>
                {feat.icon}
              </div>
              <h3 className="relative z-10 font-heading text-[13.5px] font-semibold text-[#1D1D1F]">{feat.title}</h3>
              <p className="relative z-10 text-[12px] text-[#3A3A3C] leading-snug">{feat.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
