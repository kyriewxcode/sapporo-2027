import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { TravelerId, TravelerProfile } from '../types/trip';

interface TravelerModalProps {
  open: boolean;
  onClose: () => void;
  travelers: Record<TravelerId, TravelerProfile>;
  onSave: (nameA: string, nameB: string) => void;
}

export const TravelerModal: React.FC<TravelerModalProps> = ({
  open,
  onClose,
  travelers,
  onSave,
}) => {
  const [nameA, setNameA] = useState(travelers.a.name);
  const [nameB, setNameB] = useState(travelers.b.name);

  useEffect(() => {
    if (open) {
      setNameA(travelers.a.name);
      setNameB(travelers.b.name);
    }
  }, [open, travelers]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(nameA.trim() || 'Xiuzhi', nameB.trim() || 'Xin');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="traveler-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#101418]/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] bg-[#FCFCFA] p-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-9"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E2E4DF] pb-4">
          <div>
            <h2
              id="traveler-modal-title"
              className="font-editorial text-[24px] font-normal tracking-[0.04em] text-[#171A1D]"
            >
              旅伴昵称设置
            </h2>
            <p className="mt-1 text-[12.5px] text-[#616A70]">
              用于愿望投票、署名与个人打包核销，机票护照姓名保持原样。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-[#525A60] active:scale-90 hover:text-[#171A1D]"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div>
            <label className="flex items-center justify-between text-[12px] text-[#171A1D]">
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2B5972]" />
                旅伴一
              </span>
              <span className="tabular text-[11.5px] tracking-[0.08em] text-[#616A70]">
                {travelers.a.passportName}
              </span>
            </label>
            <input
              type="text"
              maxLength={16}
              value={nameA}
              onChange={(e) => setNameA(e.target.value)}
              className="folio-input mt-1.5 w-full py-2 text-[15px]"
            />
          </div>

          <div>
            <label className="flex items-center justify-between text-[12px] text-[#171A1D]">
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2B5C4D]" />
                旅伴二
              </span>
              <span className="tabular text-[11.5px] tracking-[0.08em] text-[#616A70]">
                {travelers.b.passportName}
              </span>
            </label>
            <input
              type="text"
              maxLength={16}
              value={nameB}
              onChange={(e) => setNameB(e.target.value)}
              className="folio-input mt-1.5 w-full py-2 text-[15px]"
            />
          </div>

          <div className="flex items-center justify-end gap-6 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="text-[12.5px] text-[#616A70] hover:text-[#171A1D]"
            >
              取消
            </button>
            <button
              type="submit"
              className="btn-ink px-6 py-2 text-[12.5px] tracking-[0.1em]"
            >
              保存昵称
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
