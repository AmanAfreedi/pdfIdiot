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

const DEMO_COLORS = ['#1D1D1F', '#424245', '#6E6E73', '#8E8E93', '#D70015'];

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
  const [demoColor, setDemoColor] = useState('#1D1D1F');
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
      ? 'bg-black/[0.06] text-[#1D1D1F] border-black/10'
      : demoFontMode === 'subset'
        ? 'bg-black/[0.04] text-[#424245] border-black/10'
        : 'bg-[#D70015]/[0.08] text-[#D70015] border-[#D70015]/20';

  return (
    <div className="min-h-screen frost-canvas relative overflow-x-hidden flex flex-col text-[#1D1D1F]">
      {/* Redesigned Minimal Apple-Style Floating Navbar */}
      <header className="sticky top-0 z-30 px-4 sm:px-8 pt-4">
        <nav
          aria-label="Primary"
          className="max-w-5xl mx-auto h-[52px] frost-glass-strong rounded-full pl-3 pr-2 flex items-center justify-between gap-4 animate-fade-up"
        >
          {/* Left: Wordmark */}
          <a href="#top" className="flex items-center gap-2.5 shrink-0 pl-1">
            <span className="w-7 h-7 rounded-full bg-[#1D1D1F] text-white flex items-center justify-center shadow-xs">
              <FileText className="w-3.5 h-3.5" />
            </span>
            <span className="font-heading font-semibold text-[14.5px] tracking-[-0.02em] text-[#1D1D1F]">
              PDF Studio
            </span>
          </a>

          {/* Center: Clean minimal navigation links */}
          <div className="hidden md:flex items-center gap-1 text-[13px] font-medium text-[#6E6E73]">
            <a
              href="#preview"
              className="px-3.5 py-1.5 rounded-full hover:bg-black/[0.045] hover:text-[#1D1D1F] transition-colors"
            >
              Preview
            </a>
            <a
              href="#features"
              className="px-3.5 py-1.5 rounded-full hover:bg-black/[0.045] hover:text-[#1D1D1F] transition-colors"
            >
              Capabilities
            </a>
            <button
              type="button"
              onClick={onCreateBlank}
              className="px-3.5 py-1.5 rounded-full hover:bg-black/[0.045] hover:text-[#1D1D1F] transition-colors"
            >
              New Blank
            </button>
          </div>

          {/* Right: Frosted Upload + Primary Demo Pill */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => inputRef.current?.click()}
              className="frost-pill h-9 px-3.5 rounded-full text-[12.5px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Upload</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onLoadSample}
              className="h-9 px-4 rounded-full bg-[#1D1D1F] hover:bg-[#000000] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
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
              <div className="inline-flex items-center gap-2 frost-pill rounded-full px-3 py-1 text-[11px] font-medium text-[#424245] mb-5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1D1D1F]" />
                Local-first · Exact Embedded Fonts
              </div>

              <h1 className="font-heading text-4xl sm:text-[52px] font-semibold leading-[1.05] tracking-[-0.035em] text-[#1D1D1F] mb-4">
                Edit every detail.
                <span className="block text-[#6E6E73]">Right inside your PDF.</span>
              </h1>
              <p className="text-[15.5px] text-[#424245] leading-relaxed max-w-[470px]">
                Open any PDF to edit text live in its real embedded font, replace images, draw
                shapes, fill forms, and export a crisp, valid document.
              </p>
            </div>

            {/* Frosted Apple Glass Drop Zone with Glass Upload PDF Button */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onMouseMove={handleZoneMove}
              onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
              className={`animate-fade-up delay-75 relative overflow-hidden frost-glass-strong rounded-[28px] p-8 text-center transition-all duration-300 ${
                dragging ? 'scale-[1.015] ring-2 ring-[#1D1D1F]/40' : 'frost-card-hover'
              }`}
            >
              {/* Soft silver specular spotlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: spot.active || dragging ? 1 : 0,
                  background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(255, 255, 255, 0.9), rgba(210, 210, 216, 0.16) 45%, transparent 72%)`,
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
                  <div className="animate-pulse-ring absolute inset-0 rounded-2xl bg-black/[0.08]" />
                  <div className="relative w-14 h-14 rounded-2xl frost-glass flex items-center justify-center text-[#1D1D1F]">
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
                <p className="text-xs text-[#6E6E73] mb-5">
                  Up to 50 MB · Password-protected PDFs supported
                </p>

                {/* Glass Upload PDF Button */}
                <GlassButton
                  material="tinted"
                  size="lg"
                  className="bg-white/85 text-[#1D1D1F] border border-black/[0.08] shadow-sm mb-4"
                  icon={<Upload />}
                  iconPosition="start"
                  disabled={loading}
                  onClick={() => inputRef.current?.click()}
                >
                  Upload PDF
                </GlassButton>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {['Exact Fonts', 'Images', 'Forms', 'True Redact'].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-black/[0.04] border border-black/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-[#424245]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-[#D70015]/[0.07] border border-[#D70015]/20 px-4 py-2.5 text-sm text-[#D70015]">
                {error}
              </div>
            )}

            {/* Action Row */}
            <div className="animate-fade-up delay-150 flex flex-wrap items-center gap-3">
              <GlassActionButton
                material="tinted"
                size="lg"
                className="bg-[#1D1D1F] text-white"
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
                className="bg-white/75 text-[#1D1D1F] border border-black/[0.08]"
                icon={<FilePlus2 />}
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
                className="absolute -inset-3 -rotate-1 rounded-[34px] bg-white/45 border border-white/80"
              />

              <div className="relative frost-glass-strong rounded-[28px] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-black/[0.06]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-black/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-black/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-black/15" />
                    <span className="ml-2 text-[11.5px] font-medium text-[#6E6E73]">
                      Live Preview
                    </span>
                  </div>

                  <GlassTabs
                    aria-label="Font mode preview"
                    size="sm"
                    surface="liquid"
                    highlightClassName="bg-[#1D1D1F] text-white"
                    className="bg-black/[0.05] text-[#424245]"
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
                <div className="bg-white rounded-2xl shadow-[0_14px_34px_-14px_rgba(0,0,0,0.12)] border border-black/[0.06] p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-medium text-[#86868B] block mb-1">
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
                        className="w-full text-xl rounded-lg px-2 py-1 -mx-2 bg-[#F5F5F7] hover:bg-[#EFEFF2] focus:bg-white ring-1 ring-black/10 focus:ring-2 focus:ring-[#1D1D1F]/40 outline-none transition-all"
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
                      className="bg-[#F5F5F7] text-[#1D1D1F] border border-black/[0.06]"
                    >
                      <GlassButtonGroupItem
                        aria-label="Toggle Bold"
                        onClick={() => setDemoBold((b) => !b)}
                        className={demoBold ? '!bg-[#1D1D1F] !text-white' : ''}
                      >
                        <Bold />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label="Toggle Italic"
                        onClick={() => setDemoItalic((i) => !i)}
                        className={demoItalic ? '!bg-[#1D1D1F] !text-white' : ''}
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
                          className={`w-5 h-5 rounded-full transition-transform ${
                            demoColor === c
                              ? 'scale-125 ring-2 ring-offset-1 ring-[#1D1D1F]'
                              : 'hover:scale-110'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Interactive Redact Demo Row */}
                  <div className="rounded-xl bg-[#F5F5F7] border border-black/[0.05] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] font-medium uppercase tracking-wider text-[#86868B] mb-0.5">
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
                          ? 'bg-[#D70015] text-white border-[#D70015]'
                          : 'bg-white text-[#1D1D1F] border-black/10 hover:bg-[#EFEFF2]'
                      }`}
                    >
                      {demoRedact ? <Check className="w-3 h-3" /> : <Eraser className="w-3 h-3" />}
                      {demoRedact ? 'Redacted' : 'True Redact'}
                    </button>
                  </div>

                  <p className="text-[11px] text-[#6E6E73] flex items-center justify-between">
                    <span>Real PDF text · Editable inline · Preserves layout</span>
                    <span className="font-medium text-[#1D1D1F]">100% local</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Minimal Frost Capability Bento */}
        <section id="features" className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-300">
          {[
            {
              icon: <Type className="w-4 h-4 text-[#1D1D1F]" />,
              title: 'Real Embedded Fonts',
              desc: 'Extracts PDF fonts live with subset detection & smart fallback.',
            },
            {
              icon: <ShieldCheck className="w-4 h-4 text-[#1D1D1F]" />,
              title: 'True Redaction',
              desc: 'Permanently strips text, images, widgets, and notes on export.',
            },
            {
              icon: <FormInput className="w-4 h-4 text-[#1D1D1F]" />,
              title: 'Forms, Links & Notes',
              desc: 'Edit AcroForm fields, sticky notes, highlights, and URI links.',
            },
            {
              icon: <Eye className="w-4 h-4 text-[#1D1D1F]" />,
              title: 'Preview Final PDF',
              desc: 'Inspect the actual PyMuPDF output before downloading.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="frost-glass frost-card-hover rounded-2xl p-4 flex flex-col gap-2"
            >
              <div className="w-8 h-8 rounded-xl bg-white/90 border border-black/[0.06] flex items-center justify-center shadow-xs">
                {feat.icon}
              </div>
              <h3 className="font-heading text-[13.5px] font-semibold text-[#1D1D1F]">{feat.title}</h3>
              <p className="text-[12px] text-[#6E6E73] leading-snug">{feat.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
