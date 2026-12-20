import { useState } from 'react';
import { Delete, X } from 'lucide-react';

interface KeypadModalProps {
  discoveredDigits: [string, string, string, string];
  onSubmit: (code: string) => boolean;
  onClose: () => void;
}

export function KeypadModal({ discoveredDigits, onSubmit, onClose }: KeypadModalProps) {
  const [entered, setEntered] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pressDigit = (d: string) => {
    setErrorMsg(null);
    if (entered.length < 4) {
      setEntered((prev) => prev + d);
    }
  };

  const handleClear = () => {
    setErrorMsg(null);
    setEntered('');
  };

  const handleSubmit = () => {
    if (entered.length !== 4) {
      setErrorMsg('Dört haneli şifre girin.');
      return;
    }
    const ok = onSubmit(entered);
    if (!ok) {
      setErrorMsg('Yanlış şifre. Kilit yerinden oynamadı.');
      setEntered('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.86)' }}
    >
      <div
        className="w-full max-w-sm border border-white/15 p-6"
        style={{ backgroundColor: '#121517' }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs text-[#c8a26b] tracking-wider">Arşiv ve Kütüphane</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#e6e2da]">
              Kasa Şifresi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#e6e2da] hover:border-[#c8a26b]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4-digit display readout */}
        <div className="mt-5 flex items-center justify-center gap-3 border border-white/15 bg-[#0a0d0f] py-4 font-mono text-3xl tracking-[0.22em] text-[#e6c48a] tabular-nums">
          <span>{entered[0] ?? '–'}</span>
          <span>{entered[1] ?? '–'}</span>
          <span>{entered[2] ?? '–'}</span>
          <span>{entered[3] ?? '–'}</span>
        </div>

        {/* Clues found readout */}
        <p className="mt-3 text-center text-xs text-[#a39d92]">
          Bulunan ipuçları: {discoveredDigits.join(' · ')}
        </p>

        {errorMsg && (
          <p className="mt-2 text-center text-xs text-[#d66658]" role="alert">
            {errorMsg}
          </p>
        )}

        <div className="mt-5 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pressDigit(d)}
              className="h-12 border border-white/15 bg-[#181c20] font-mono text-lg text-[#e6e2da] transition-colors hover:border-[#c8a26b] hover:bg-[#22262b]"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="flex h-12 items-center justify-center border border-white/15 bg-[#181c20] text-[#b4aea4] hover:border-white/35"
            aria-label="Temizle"
          >
            <Delete className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => pressDigit('0')}
            className="h-12 border border-white/15 bg-[#181c20] font-mono text-lg text-[#e6e2da] transition-colors hover:border-[#c8a26b] hover:bg-[#22262b]"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="h-12 bg-[#c8a26b] font-sans text-sm font-semibold text-[#0b0d0f] transition-colors hover:bg-[#dab67f]"
          >
            Aç
          </button>
        </div>
      </div>
    </div>
  );
}
