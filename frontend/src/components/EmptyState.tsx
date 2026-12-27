import React, { useRef, useState } from 'react';
import { FilePlus2, FileText, Sparkles, UploadCloud } from 'lucide-react';

interface EmptyStateProps {
  loading: boolean;
  error: string | null;
  onUploadFile: (file: File) => void;
  onCreateBlank: () => void;
  onLoadSample: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  loading,
  error,
  onUploadFile,
  onCreateBlank,
  onLoadSample,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#EEF2F6]">
      <header className="h-[52px] bg-white border-b border-[#E4E5E7] px-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1E293B] flex items-center justify-center text-white">
            <FileText className="w-4 h-4" />
          </div>
          <span className="font-heading font-semibold text-[15px] tracking-tight text-[#0F172A]">
            PDF Studio
          </span>
        </div>
        <span className="text-xs text-[#475569]">Local-first · Real embedded fonts · Selectable PDF export</span>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-[560px]">
          <div className="text-center mb-8">
            <h1 className="font-heading text-3xl font-semibold tracking-tight text-[#0F172A] mb-2">
              Edit everything in your PDF
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              Open any PDF to edit text inline in its real embedded font, replace images, add shapes,
              signatures, notes, and form values—then export a crisp, valid PDF.
            </p>
          </div>

          <div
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
            className={`bg-white rounded-2xl border-2 border-dashed p-10 text-center transition-colors shadow-xs ${
              dragging
                ? 'border-[#2563EB] bg-[#EFF6FF]'
                : 'border-[#CBD5E1] hover:border-[#2563EB]/70'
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
            <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-4">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="font-heading text-base font-medium text-[#0F172A] mb-1">
              {loading ? 'Opening document...' : 'Drop a PDF here, or click to browse'}
            </p>
            <p className="text-xs text-[#475569]">Up to 50 MB · Password-protected PDFs supported</p>
          </div>

          {error && (
            <div className="mt-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-sm text-[#DC2626]">
              {error}
            </div>
          )}

          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium px-4 py-2.5 transition-colors disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              Try Sample PDF
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onCreateBlank}
              className="inline-flex items-center gap-2 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E4E5E7] text-[#1E293B] text-sm font-medium px-4 py-2.5 transition-colors disabled:opacity-60"
            >
              <FilePlus2 className="w-4 h-4" />
              Create Blank PDF
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
