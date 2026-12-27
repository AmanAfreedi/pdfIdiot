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
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4">
      <div className="obsidian-glass-strong rounded-3xl w-full max-w-[400px] p-6 animate-fade-up text-white">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-300/35 text-emerald-300 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading text-base font-semibold text-white">
                Password Required
              </h2>
              <p className="text-xs text-slate-300 truncate max-w-[240px]">{filename}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-slate-300 hover:text-white p-1 rounded-full hover:bg-white/10"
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
            className="w-full rounded-xl glass-input px-3.5 py-2.5 text-sm outline-none"
          />
          {error && <p className="text-xs text-red-300">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full glass-pill px-4 py-2 text-sm text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !password}
              className="rounded-full emerald-glass-btn px-5 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {loading ? 'Unlocking...' : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
