import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';

interface UnlockDialogProps {
  filename: string;
  loading: boolean;
  error: string | null;
  onUnlock: (password: string) => void;
  onCancel: () => void;
}

export const UnlockDialog: React.FC<UnlockDialogProps> = ({
  filename,
  loading,
  error,
  onUnlock,
  onCancel,
}) => {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    onUnlock(password);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#161513]/30 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#FBF9F5] border border-[#161513]/10 rounded-3xl shadow-2xl w-full max-w-[400px] p-6 animate-fade-up">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading text-base font-semibold text-[#0F172A]">
                Password Required
              </h2>
              <p className="text-xs text-[#475569] truncate max-w-[240px]">{filename}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-[#475569] hover:text-[#0F172A] p-1 rounded-md"
            aria-label="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter PDF password"
            autoFocus
            className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB]"
          />
          {error && <p className="text-xs text-[#DC2626]">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-[#E4E5E7] bg-white hover:bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#1E293B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !password}
              className="rounded-full bg-[#161513] hover:bg-[#2C2A26] text-[#F4F1EA] px-5 py-2 text-sm font-medium disabled:opacity-60"
            >
              {loading ? 'Unlocking...' : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
