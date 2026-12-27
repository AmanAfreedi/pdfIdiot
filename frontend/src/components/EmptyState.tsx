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
  UploadCloud,
} from 'lucide-react';
import {
  GlassActionButton,
  GlassBadge,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassCard,
  GlassTabs,
} from '@/components/liquid-glass';

interface EmptyStateProps {
  loading: boolean;
  error: string | null;
  onUploadFile: (file: File) => void;
  onCreateBlank: () => Promise<void>;
  onLoadSample: () => Promise<void>;
}

const DEMO_COLORS = ['#161513', '#1B4332', '#9C6B30', '#A61B1B', '#3E4C59'];

export const EmptyState: React.FC<EmptyStateProps> = ({
  loading,
  error,
  onUploadFile,
  onCreateBlank,
  onLoadSample,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  // Live interactive mini-PDF sandbox state
  const [demoTitle, setDemoTitle] = useState('Northstar Brief');
  const [demoBold, setDemoBold] = useState(true);
  const [demoItalic, setDemoItalic] = useState(false);
  const [demoColor, setDemoColor] = useState('#161513');
  const [demoRedact, setDemoRedact] = useState(false);
  const [demoFontMode, setDemoFontMode] = useState<'exact' | 'subset' | 'fallback'>('exact');

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const fontBadgeTone =
    demoFontMode === 'exact'
      ? 'bg-[#1B4332]/12 text-[#1B4332] border-[#1B4332]/20'
      : demoFontMode === 'subset'
        ? 'bg-[#9C6B30]/12 text-[#7C5221] border-[#9C6B30]/25'
        : 'bg-[#A61B1B]/10 text-[#A61B1B] border-[#A61B1B]/20';

  return (
    <div className="min-h-screen editorial-canvas relative overflow-x-hidden flex flex-col">
      {/* Subtle warm architectural ambient glow pools */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="animate-drift-a absolute -top-28 -left-24 w-[480px] h-[480px] rounded-full bg-[#C4A272]/28 blur-3xl" />
        <div className="animate-drift-b absolute top-12 -right-28 w-[460px] h-[460px] rounded-full bg-[#1B4332]/18 blur-3xl" />
        <div className="animate-drift-a absolute -bottom-32 left-1/3 w-[440px] h-[440px] rounded-full bg-[#B08968]/22 blur-3xl" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 px-4 sm:px-8 pt-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 animate-fade-up">
            <div className="w-9 h-9 rounded-full bg-[#161513] text-[#F4F1EA] flex items-center justify-center shadow-sm">
              <FileText className="w-4 h-4" />
            </div>
            <span className="font-heading font-semibold text-[15px] text-[#161513]">
              PDF Studio
            </span>
            <div className="relative ml-1 hidden sm:block">
              <GlassBadge className="bg-[#1B4332] text-[#F4F1EA]" speed={0.32}>
                Local
              </GlassBadge>
            </div>
          </div>

          <div className="flex items-center gap-2 animate-fade-up">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#3C3832] mr-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1B4332]" />
              Engine Ready · Real Embedded Fonts
            </span>
            <GlassButton
              size="md"
              material="clear"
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
          {/* Left Column: Editorial Headline + Glass Drop Zone + WebGL2 Actions */}
          <div className="lg:col-span-6 space-y-6">
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#161513]/[0.06] border border-[#161513]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#3C3832] mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9C6B30]" />
                Obsidian Engine · True PDF Editing
              </div>

              <h1 className="font-heading text-4xl sm:text-[48px] font-bold leading-[1.06] tracking-tight text-[#161513] mb-3.5">
                Edit every detail
                <span className="block bg-gradient-to-r from-[#1B4332] via-[#2D5A45] to-[#9C6B30] bg-clip-text text-transparent">
                  right inside your PDF.
                </span>
              </h1>
              <p className="text-[15px] text-[#3C3832] leading-relaxed max-w-[490px]">
                Drop in any PDF to edit text live in its exact font, replace images, add shapes,
                signatures, notes, and form values—then export a crisp, valid PDF.
              </p>
            </div>

            {/* Real WebGL2 GlassCard Drop Zone */}
            <GlassCard
              surface="frosted"
              tintAmount={0.55}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
              }}
              className={`animate-fade-up delay-75 p-8 text-center rounded-[28px] transition-transform duration-300 cursor-pointer ${
                dragging ? 'scale-[1.02] ring-2 ring-[#9C6B30]' : 'hover:-translate-y-0.5'
              }`}
            >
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

              <div className="flex flex-col items-center">
                <div className="relative mb-4">
                  <div className="animate-pulse-ring absolute inset-0 rounded-2xl bg-[#9C6B30]/25" />
                  <div className="relative w-14 h-14 rounded-2xl bg-[#161513] text-[#F4F1EA] flex items-center justify-center shadow-md">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                </div>
                <p className="font-heading text-base font-semibold text-[#161513] mb-1">
                  {loading
                    ? 'Extracting fonts & parsing document...'
                    : dragging
                      ? 'Release to open your PDF'
                      : 'Drop a PDF here, or click to browse'}
                </p>
                <p className="text-xs text-[#666057] mb-4">
                  Up to 50 MB · Password-protected PDFs supported
                </p>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {['Exact Fonts', 'Images', 'Forms', 'True Redact'].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#161513]/[0.05] border border-[#161513]/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-[#3C3832]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </GlassCard>

            {error && (
              <div className="rounded-2xl bg-[#A61B1B]/10 border border-[#A61B1B]/25 px-4 py-2.5 text-sm text-[#A61B1B]">
                {error}
              </div>
            )}

            {/* Primary Real WebGL2 Droplet ActionButton + Secondary Clear GlassButton */}
            <div className="animate-fade-up delay-150 flex flex-wrap items-center gap-3">
              <GlassActionButton
                material="tinted"
                size="lg"
                className="bg-[#161513] text-[#F4F1EA]"
                pendingLabel="Loading Demo"
                successLabel="Ready"
                errorLabel="Retry"
                resetAfter={1600}
                onAction={onLoadSample}
              >
                Try Sample PDF
              </GlassActionButton>

              <GlassButton
                material="clear"
                size="lg"
                icon={<FilePlus2 />}
                iconPosition="start"
                disabled={loading}
                onClick={onCreateBlank}
              >
                Create Blank PDF
              </GlassButton>
            </div>
          </div>

          {/* Right Column: Live Interactive Mini-PDF Sandbox inside WebGL2 GlassCard */}
          <div className="lg:col-span-6 animate-fade-up delay-225">
            <div className="relative animate-float-gentle">
              <div
                aria-hidden="true"
                className="absolute -inset-3 -rotate-1 rounded-[32px] bg-gradient-to-br from-[#C4A272]/25 via-transparent to-[#1B4332]/20 border border-white/40"
              />

              <GlassCard surface="frosted" live tintAmount={0.48} className="relative rounded-[28px] p-4 sm:p-5">
                {/* Header bar with real GlassTabs sliding lens */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-[#161513]/[0.07]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D9CFC1] border border-[#161513]/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#C4A272]/70 border border-[#161513]/10" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1B4332]/70 border border-[#161513]/10" />
                    <span className="ml-2 text-[11px] font-semibold text-[#3C3832]">
                      Live Preview
                    </span>
                  </div>

                  <GlassTabs
                    aria-label="Font mode preview"
                    size="sm"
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
                <div className="bg-white rounded-2xl shadow-[0_14px_34px_-12px_rgba(22,21,19,0.16)] border border-[#161513]/[0.08] p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-[#666057] block mb-1">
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
                        className="w-full text-xl rounded-lg px-2 py-1 -mx-2 bg-[#F4F1EA]/70 hover:bg-[#F4F1EA] focus:bg-white ring-1 ring-[#9C6B30]/35 focus:ring-2 focus:ring-[#9C6B30] outline-none transition-all"
                      />
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${fontBadgeTone}`}>
                      {demoFontMode}
                    </span>
                  </div>

                  {/* Interactive toolbar using real GlassButtonGroup */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#161513]/[0.06]">
                    <GlassButtonGroup aria-label="Demo text formatting" size="sm">
                      <GlassButtonGroupItem
                        aria-label="Toggle Bold"
                        onClick={() => setDemoBold((b) => !b)}
                        className={demoBold ? 'text-[#9C6B30]' : ''}
                      >
                        <Bold />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label="Toggle Italic"
                        onClick={() => setDemoItalic((i) => !i)}
                        className={demoItalic ? 'text-[#9C6B30]' : ''}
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
                              ? 'scale-125 ring-2 ring-offset-1 ring-[#9C6B30]'
                              : 'hover:scale-110'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Interactive Redact Demo Row */}
                  <div className="rounded-xl bg-[#FBF9F5] border border-[#161513]/[0.07] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#666057] mb-0.5">
                        Account Reference
                      </div>
                      <div
                        className={`inline-block font-mono text-xs font-semibold px-2 py-0.5 rounded transition-all duration-300 ${
                          demoRedact
                            ? 'true-redact-hatch text-transparent select-none'
                            : 'bg-white border border-[#161513]/10 text-[#161513]'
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
                          ? 'bg-[#A61B1B] text-white border-[#A61B1B]'
                          : 'bg-white text-[#161513] border-[#161513]/12 hover:bg-[#F4F1EA]'
                      }`}
                    >
                      {demoRedact ? <Check className="w-3 h-3" /> : <Eraser className="w-3 h-3" />}
                      {demoRedact ? 'Redacted' : 'True Redact'}
                    </button>
                  </div>

                  <p className="text-[11px] text-[#666057] flex items-center justify-between">
                    <span>Real PDF text · Editable inline · Preserves layout</span>
                    <span className="font-mono text-[#1B4332] font-semibold">100% local</span>
                  </p>
                </div>
              </GlassCard>
            </div>
          </div>
        </div>

        {/* Refined Warm Editorial Capability Strip */}
        <section className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-300">
          {[
            {
              icon: <Type className="w-4 h-4 text-[#161513]" />,
              title: 'Real Embedded Fonts',
              desc: 'Extracts PDF fonts live with subset detection & smart fallback.',
            },
            {
              icon: <ShieldCheck className="w-4 h-4 text-[#A61B1B]" />,
              title: 'True Redaction',
              desc: 'Permanently strips text, images, widgets, and notes on export.',
            },
            {
              icon: <FormInput className="w-4 h-4 text-[#9C6B30]" />,
              title: 'Forms, Links & Notes',
              desc: 'Edit AcroForm fields, sticky notes, highlights, and URI links.',
            },
            {
              icon: <Eye className="w-4 h-4 text-[#1B4332]" />,
              title: 'Preview Final PDF',
              desc: 'Inspect the actual PyMuPDF output before downloading.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="rounded-2xl bg-[#FBF9F5]/85 backdrop-blur-md border border-white/80 shadow-[0_6px_22px_-10px_rgba(22,21,19,0.12)] hover:-translate-y-0.5 transition-transform duration-300 p-4 flex flex-col gap-2"
            >
              <div className="w-8 h-8 rounded-xl bg-white border border-[#161513]/[0.07] flex items-center justify-center shadow-xs">
                {feat.icon}
              </div>
              <h3 className="font-heading text-[13px] font-semibold text-[#161513]">{feat.title}</h3>
              <p className="text-[11.5px] text-[#666057] leading-snug">{feat.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
