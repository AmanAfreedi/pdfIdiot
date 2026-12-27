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

const DEMO_COLORS = ['#0F172A', '#059669', '#B45309', '#DC2626', '#334155'];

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
  const [demoColor, setDemoColor] = useState('#0F172A');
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
      ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/25'
      : demoFontMode === 'subset'
        ? 'bg-amber-500/15 text-amber-800 border-amber-500/30'
        : 'bg-red-500/15 text-red-700 border-red-500/25';

  return (
    <div className="min-h-screen smoked-canvas relative overflow-x-hidden flex flex-col text-[#F8FAFC]">
      {/* Soft luminous jewel-tone orbs behind smoked glass */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="animate-drift-a absolute -top-32 -left-24 w-[480px] h-[480px] rounded-full bg-emerald-500/18 blur-3xl" />
        <div className="animate-drift-b absolute top-14 -right-28 w-[460px] h-[460px] rounded-full bg-teal-400/14 blur-3xl" />
        <div className="animate-drift-a absolute -bottom-32 left-1/3 w-[440px] h-[440px] rounded-full bg-[#D4B483]/14 blur-3xl" />
      </div>

      {/* Floating Smoked-Glass Pill Header */}
      <header className="sticky top-0 z-30 px-4 sm:px-8 pt-4">
        <div className="max-w-6xl mx-auto h-14 obsidian-glass-strong rounded-full px-4 sm:px-5 flex items-center justify-between animate-fade-up">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-b from-emerald-400/40 to-emerald-700/40 border border-emerald-300/40 flex items-center justify-center text-emerald-100 shadow-sm">
              <FileText className="w-4 h-4" />
            </div>
            <span className="font-heading font-semibold text-[15px] text-white">
              PDF Studio
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Local
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-300">
              Real Embedded Fonts · True Redaction
            </span>
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-white/15 text-white border border-white/25"
              icon={<ArrowRight />}
              disabled={loading}
              onClick={onLoadSample}
            >
              Open Demo
            </GlassButton>
          </div>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-2 glass-pill rounded-full px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-200 mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D4B483]" />
                Smoked Glass Edition · Instant Live Editing
              </div>

              <h1 className="font-heading text-4xl sm:text-[48px] font-bold leading-[1.06] tracking-tight text-white mb-3.5">
                Edit every detail
                <span className="block bg-gradient-to-r from-emerald-300 via-teal-200 to-[#E5CFA3] bg-clip-text text-transparent">
                  right inside your PDF.
                </span>
              </h1>
              <p className="text-[15px] text-slate-300 leading-relaxed max-w-[495px]">
                Drop in any PDF to edit text live in its exact font, replace images, add shapes,
                signatures, notes, and form values—then export a crisp, valid PDF.
              </p>
            </div>

            {/* Smoked Liquid Glass Drop Zone with Dedicated Glass Upload Button */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onMouseMove={handleZoneMove}
              onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
              className={`animate-fade-up delay-75 relative overflow-hidden obsidian-glass-strong rounded-[28px] p-8 text-center transition-all duration-300 ${
                dragging ? 'scale-[1.02] ring-2 ring-emerald-400' : 'glass-card-hover'
              }`}
            >
              {/* Cursor-tracking specular glass sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: spot.active || dragging ? 1 : 0,
                  background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(16, 185, 129, 0.20), rgba(255,255,255,0.08) 40%, transparent 72%)`,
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
                  <div className="animate-pulse-ring absolute inset-0 rounded-2xl bg-emerald-400/30" />
                  <div className="relative w-14 h-14 rounded-2xl obsidian-glass flex items-center justify-center text-emerald-300">
                    <UploadCloud className="w-7 h-7" />
                  </div>
                </div>
                <p className="font-heading text-base font-semibold text-white mb-1">
                  {loading
                    ? 'Extracting fonts & parsing document...'
                    : dragging
                      ? 'Release to open your PDF'
                      : 'Drop your PDF right here'}
                </p>
                <p className="text-xs text-slate-300 mb-5">
                  Up to 50 MB · Password-protected PDFs supported
                </p>

                {/* Dedicated Real WebGL2 Glass Upload PDF Button */}
                <GlassButton
                  material="tinted"
                  size="lg"
                  className="bg-emerald-500/30 text-white border border-emerald-300/45 mb-4"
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
                      className="rounded-full bg-white/[0.07] border border-white/[0.14] px-2.5 py-0.5 text-[11px] font-medium text-slate-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-red-500/15 border border-red-400/30 backdrop-blur-md px-4 py-2.5 text-sm text-red-200">
                {error}
              </div>
            )}

            {/* Primary Real WebGL2 Droplet ActionButton + Secondary GlassButton */}
            <div className="animate-fade-up delay-150 flex flex-wrap items-center gap-3">
              <GlassActionButton
                material="tinted"
                size="lg"
                className="bg-emerald-600/80 text-white border border-emerald-300/35"
                pendingLabel="Loading Demo"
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
                className="bg-white/12 text-white border border-white/22"
                icon={<FilePlus2 />}
                iconPosition="start"
                disabled={loading}
                onClick={onCreateBlank}
              >
                Create Blank PDF
              </GlassButton>
            </div>
          </div>

          {/* Right Column: Live Interactive Mini-PDF inside Smoked Liquid Glass Frame */}
          <div className="lg:col-span-6 animate-fade-up delay-225">
            <div className="relative animate-float-gentle">
              <div
                aria-hidden="true"
                className="absolute -inset-3 -rotate-1 rounded-[32px] bg-gradient-to-br from-emerald-500/18 via-transparent to-[#D4B483]/16 border border-white/12"
              />

              <div className="relative obsidian-glass-strong rounded-[28px] p-4 sm:p-5">
                {/* Header bar with real GlassTabs sliding lens */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-white/[0.10]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/25 border border-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D4B483]/70 border border-white/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80 border border-white/15" />
                    <span className="ml-2 text-[11px] font-semibold text-slate-200">
                      Live Preview
                    </span>
                  </div>

                  <GlassTabs
                    aria-label="Font mode preview"
                    size="sm"
                    surface="liquid"
                    highlightClassName="bg-emerald-500/85 text-white"
                    className="bg-white/10 text-slate-200"
                    value={demoFontMode}
                    onValueChange={(v) => setDemoFontMode(v)}
                    options={[
                      { value: 'exact', label: 'Exact' },
                      { value: 'subset', label: 'Subset' },
                      { value: 'fallback', label: 'Fallback' },
                    ]}
                  />
                </div>

                {/* Crisp opaque white PDF sheet */}
                <div className="bg-white text-[#0F172A] rounded-2xl shadow-[0_18px_40px_-14px_rgba(0,0,0,0.55)] border border-white/70 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 block mb-1">
                        Click headline to edit live
                      </span>
                      <input
                        type="text"
                        value={demoTitle}
                        onChange={(e) => setDemoTitle(e.target.value)}
                        aria-label="Interactive demo PDF headline"
                        style={{
                          color: demoColor,
                          fontWeight: demoBold ? 700 : 400,
                          fontStyle: demoItalic ? 'italic' : 'normal',
                        }}
                        className="w-full text-xl rounded-lg px-2 py-1 -mx-2 bg-emerald-50/70 hover:bg-emerald-50 focus:bg-white ring-1 ring-emerald-600/35 focus:ring-2 focus:ring-emerald-600 outline-none transition-all"
                      />
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${fontBadgeTone}`}>
                      {demoFontMode}
                    </span>
                  </div>

                  {/* Interactive toolbar using real GlassButtonGroup */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                    <GlassButtonGroup
                      aria-label="Demo text formatting"
                      size="sm"
                      material="tinted"
                      className="bg-slate-100 text-slate-900"
                    >
                      <GlassButtonGroupItem
                        aria-label="Toggle Bold"
                        onClick={() => setDemoBold((b) => !b)}
                        className={demoBold ? '!bg-emerald-600 !text-white' : ''}
                      >
                        <Bold />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label="Toggle Italic"
                        onClick={() => setDemoItalic((i) => !i)}
                        className={demoItalic ? '!bg-emerald-600 !text-white' : ''}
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
                              ? 'scale-125 ring-2 ring-offset-1 ring-emerald-600'
                              : 'hover:scale-110'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Interactive Redact Demo Row */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-0.5">
                        Account Reference
                      </div>
                      <div
                        className={`inline-block font-mono text-xs font-semibold px-2 py-0.5 rounded transition-all duration-300 ${
                          demoRedact
                            ? 'true-redact-hatch text-transparent select-none'
                            : 'bg-white border border-slate-200 text-slate-900'
                        }`}
                      >
                        ACC-9482-NORTHSTAR
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoRedact((r) => !r)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold border transition-all ${
                        demoRedact
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {demoRedact ? <Check className="w-3 h-3" /> : <Eraser className="w-3 h-3" />}
                      {demoRedact ? 'Redacted' : 'True Redact'}
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 flex items-center justify-between">
                    <span>Real PDF text · Editable inline · Preserves layout</span>
                    <span className="font-mono text-emerald-700 font-semibold">100% local</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* All-Glass Bento Capability Strip */}
        <section className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-300">
          {[
            {
              icon: <Type className="w-4 h-4 text-emerald-300" />,
              title: 'Real Embedded Fonts',
              desc: 'Extracts PDF fonts live with subset detection & smart fallback.',
            },
            {
              icon: <ShieldCheck className="w-4 h-4 text-red-300" />,
              title: 'True Redaction',
              desc: 'Permanently strips text, images, widgets, and notes on export.',
            },
            {
              icon: <FormInput className="w-4 h-4 text-[#E5CFA3]" />,
              title: 'Forms, Links & Notes',
              desc: 'Edit AcroForm fields, sticky notes, highlights, and URI links.',
            },
            {
              icon: <Eye className="w-4 h-4 text-teal-300" />,
              title: 'Preview Final PDF',
              desc: 'Inspect the actual PyMuPDF output before downloading.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="obsidian-glass glass-card-hover rounded-2xl p-4 flex flex-col gap-2"
            >
              <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.15] flex items-center justify-center">
                {feat.icon}
              </div>
              <h3 className="font-heading text-[13px] font-semibold text-white">{feat.title}</h3>
              <p className="text-[11.5px] text-slate-300 leading-snug">{feat.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
