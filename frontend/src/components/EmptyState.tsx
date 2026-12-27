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
  Sparkles,
  Type,
  UploadCloud,
} from 'lucide-react';

interface EmptyStateProps {
  loading: boolean;
  error: string | null;
  onUploadFile: (file: File) => void;
  onCreateBlank: () => void;
  onLoadSample: () => void;
}

const DEMO_COLORS = ['#0F172A', '#0071E3', '#7C3AED', '#DC2626', '#059669'];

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
  const [demoFontMode, setDemoFontMode] = useState<'EXACT' | 'SUBSET' | 'FALLBACK'>('EXACT');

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

  const fontBadgeClass =
    demoFontMode === 'EXACT'
      ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/25'
      : demoFontMode === 'SUBSET'
        ? 'bg-blue-500/15 text-blue-700 border-blue-500/25'
        : 'bg-amber-500/15 text-amber-800 border-amber-500/30';

  return (
    <div className="min-h-screen glass-canvas relative overflow-x-hidden flex flex-col">
      {/* Animated floating ambient color orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="animate-orb-a absolute -top-28 -left-24 w-[440px] h-[440px] rounded-full bg-sky-300/35 blur-3xl" />
        <div className="animate-orb-b absolute top-10 -right-28 w-[460px] h-[460px] rounded-full bg-indigo-300/30 blur-3xl" />
        <div className="animate-orb-a absolute -bottom-32 left-1/3 w-[420px] h-[420px] rounded-full bg-pink-200/30 blur-3xl" />
      </div>

      {/* Floating Apple Liquid Glass Pill Header */}
      <header className="sticky top-0 z-30 px-4 sm:px-8 pt-4">
        <div className="max-w-6xl mx-auto h-14 liquid-glass-strong rounded-full px-4 sm:px-5 flex items-center justify-between animate-fade-up">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-b from-[#1E293B] to-[#0F172A] flex items-center justify-center text-white shadow-sm ring-1 ring-white/40">
              <FileText className="w-4 h-4" />
            </div>
            <span className="font-heading font-semibold text-[15px] text-[#0F172A]">
              PDF Studio
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[#334155]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/20 px-2.5 py-1 font-medium text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Engine Ready
            </span>
            <span className="text-[#64748B]">·</span>
            <span className="font-medium text-[#475569]">Local-first · Selectable export</span>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onLoadSample}
            className="liquid-glass-pill rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            Open Demo
            <ArrowRight className="w-3.5 h-3.5 text-[#0071E3]" />
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Headline + Interactive Liquid Glass Drop Zone */}
          <div className="lg:col-span-6 space-y-6">
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-1.5 liquid-glass-pill rounded-full px-3 py-1 text-[11px] font-semibold text-[#0071E3] mb-4">
                <Sparkles className="w-3.5 h-3.5" />
                Real Embedded Fonts · True Content-Stream Editing
              </div>

              <h1 className="font-heading text-4xl sm:text-[46px] font-bold leading-[1.08] tracking-tight text-[#0F172A] mb-3">
                Edit every detail
                <span className="block bg-gradient-to-r from-[#0071E3] via-[#4F46E5] to-[#7C3AED] bg-clip-text text-transparent">
                  right inside your PDF.
                </span>
              </h1>
              <p className="text-[15px] text-[#334155] leading-relaxed max-w-[500px]">
                Drop in any PDF to edit text live in its exact font, replace images, add shapes,
                signatures, notes, and form values—then export a crisp, valid PDF.
              </p>
            </div>

            {/* Interactive Spotlight Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onMouseMove={handleZoneMove}
              onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
              }}
              className={`animate-fade-up delay-75 relative overflow-hidden liquid-glass-strong rounded-[28px] p-8 text-center transition-all duration-300 ${
                dragging
                  ? 'scale-[1.02] ring-2 ring-[#0071E3] shadow-[0_24px_56px_-16px_rgba(0,113,227,0.35)]'
                  : 'glass-card-hover'
              }`}
            >
              {/* Cursor-tracking specular glass spotlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: spot.active || dragging ? 1 : 0,
                  background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(0, 113, 227, 0.14), rgba(255,255,255,0.4) 40%, transparent 70%)`,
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
                  <div className="animate-pulse-ring absolute inset-0 rounded-2xl bg-[#0071E3]/25" />
                  <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-b from-white to-sky-50 border border-white shadow-md flex items-center justify-center text-[#0071E3]">
                    <UploadCloud className="w-7 h-7" />
                  </div>
                </div>
                <p className="font-heading text-base font-semibold text-[#0F172A] mb-1">
                  {loading
                    ? 'Extracting fonts & parsing document...'
                    : dragging
                      ? 'Release to open your PDF'
                      : 'Drop a PDF here, or click to browse'}
                </p>
                <p className="text-xs text-[#475569] mb-4">
                  Up to 50 MB · Password-protected PDFs supported
                </p>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {['Exact Fonts', 'Images', 'Forms', 'True Redact'].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-white/70 border border-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#334155]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-red-500/10 backdrop-blur-md border border-red-500/25 px-4 py-2.5 text-sm text-[#B91C1C]">
                {error}
              </div>
            )}

            {/* Primary Magnetic Liquid Glass Buttons */}
            <div className="animate-fade-up delay-150 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={onLoadSample}
                className="liquid-btn-primary inline-flex items-center gap-2 rounded-full text-sm font-semibold px-6 py-3 disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                Try Sample PDF
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={onCreateBlank}
                className="liquid-glass-pill inline-flex items-center gap-2 rounded-full text-sm font-semibold text-[#0F172A] px-5 py-3 disabled:opacity-60"
              >
                <FilePlus2 className="w-4 h-4 text-[#0071E3]" />
                Create Blank PDF
              </button>
            </div>
          </div>

          {/* Right Column: Live Interactive Mini-PDF Preview Sandbox */}
          <div className="lg:col-span-6 animate-fade-up delay-225">
            <div className="relative animate-float-gentle">
              {/* Decorative glass back sheet */}
              <div
                aria-hidden="true"
                className="absolute -inset-3 -rotate-2 rounded-[32px] bg-gradient-to-br from-sky-200/40 via-white/30 to-indigo-200/40 border border-white/60 backdrop-blur-sm"
              />

              {/* Interactive Glass Showcase Shell */}
              <div className="relative liquid-glass rounded-[28px] p-4 sm:p-5">
                {/* Mock macOS-inspired window dots + live font mode pills */}
                <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-black/[0.06]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
                    <span className="ml-2 text-[11px] font-medium text-[#475569]">
                      Live Interactive Preview
                    </span>
                  </div>
                  <div className="flex items-center gap-1 bg-white/60 border border-white/80 rounded-full p-0.5">
                    {(['EXACT', 'SUBSET', 'FALLBACK'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDemoFontMode(mode)}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-all ${
                          demoFontMode === mode
                            ? 'bg-[#0F172A] text-white shadow-xs'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Crisp opaque mini-PDF sheet */}
                <div className="bg-white rounded-2xl shadow-[0_14px_34px_-12px_rgba(15,23,42,0.18)] border border-slate-200/70 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-[#64748B] block mb-1">
                        Click to edit live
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
                        className="w-full text-xl rounded-lg px-2 py-1 -mx-2 bg-sky-50/70 hover:bg-sky-50 focus:bg-white ring-1 ring-[#0071E3]/30 focus:ring-2 focus:ring-[#0071E3] outline-none transition-all"
                      />
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${fontBadgeClass}`}>
                      {demoFontMode}
                    </span>
                  </div>

                  {/* Interactive mini formatting toolbar */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDemoBold((b) => !b)}
                      title="Toggle Bold"
                      className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all ${
                        demoBold
                          ? 'bg-[#0071E3]/12 border-[#0071E3]/35 text-[#0071E3]'
                          : 'bg-slate-50 border-slate-200 text-[#475569]'
                      }`}
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoItalic((i) => !i)}
                      title="Toggle Italic"
                      className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-all ${
                        demoItalic
                          ? 'bg-[#0071E3]/12 border-[#0071E3]/35 text-[#0071E3]'
                          : 'bg-slate-50 border-slate-200 text-[#475569]'
                      }`}
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <div className="h-4 w-px bg-slate-200 mx-0.5" />
                    <div className="flex items-center gap-1.5">
                      {DEMO_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Set color ${c}`}
                          onClick={() => setDemoColor(c)}
                          style={{ backgroundColor: c }}
                          className={`w-5 h-5 rounded-full transition-transform ${
                            demoColor === c ? 'scale-125 ring-2 ring-offset-1 ring-[#0071E3]' : 'hover:scale-110'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Interactive Redact Demo Row */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-0.5">
                        Account Reference
                      </div>
                      <div
                        className={`inline-block font-mono text-xs font-semibold px-2 py-0.5 rounded transition-all duration-300 ${
                          demoRedact
                            ? 'true-redact-hatch text-transparent select-none'
                            : 'bg-white border border-slate-200 text-[#0F172A]'
                        }`}
                      >
                        ACC-9482-NORTHSTAR
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDemoRedact((r) => !r)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border transition-all ${
                        demoRedact
                          ? 'bg-[#DC2626] text-white border-[#DC2626]'
                          : 'bg-white text-[#1E293B] border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {demoRedact ? <Check className="w-3 h-3" /> : <Eraser className="w-3 h-3" />}
                      {demoRedact ? 'Redacted' : 'True Redact'}
                    </button>
                  </div>

                  <p className="text-[11px] text-[#64748B] flex items-center justify-between">
                    <span>Real PDF text · Editable inline · Preserves layout</span>
                    <span className="font-mono text-[#0071E3]">100% local</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Liquid Glass Bento Capability Strip */}
        <section className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-300">
          {[
            {
              icon: <Type className="w-4 h-4 text-[#0071E3]" />,
              title: 'Real Embedded Fonts',
              desc: 'Extracts PDF fonts live with subset detection & smart fallback.',
            },
            {
              icon: <ShieldCheck className="w-4 h-4 text-[#DC2626]" />,
              title: 'True Redaction',
              desc: 'Permanently strips text, images, widgets, and notes on export.',
            },
            {
              icon: <FormInput className="w-4 h-4 text-[#7C3AED]" />,
              title: 'Forms, Links & Notes',
              desc: 'Edit AcroForm fields, sticky notes, highlights, and URI links.',
            },
            {
              icon: <Eye className="w-4 h-4 text-[#059669]" />,
              title: 'Preview Final PDF',
              desc: 'Inspect the actual PyMuPDF output before downloading.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="liquid-glass glass-card-hover rounded-2xl p-4 flex flex-col gap-2"
            >
              <div className="w-8 h-8 rounded-xl bg-white/80 border border-white flex items-center justify-center shadow-xs">
                {feat.icon}
              </div>
              <h3 className="font-heading text-[13px] font-semibold text-[#0F172A]">{feat.title}</h3>
              <p className="text-[11.5px] text-[#475569] leading-snug">{feat.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
