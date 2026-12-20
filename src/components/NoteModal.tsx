import type { LoreNoteData } from '../game/types';

interface NoteModalProps {
  note: LoreNoteData;
  onClose: () => void;
}

export function NoteModal({ note, onClose }: NoteModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.85)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border border-[#b59c72]/35 p-7 md:p-9 text-[#231d16]"
        style={{ backgroundColor: '#c9bd9e' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#231d16]/20 pb-3 text-xs text-[#4a3e30]">
          <span>{note.location}</span>
          <span>{note.date}</span>
        </div>

        <h2 className="mt-4 font-display text-2xl font-bold text-[#1d1711]">
          {note.title}
        </h2>

        <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-[#2c2319]">
          {note.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        {note.codeDigit && (
          <div className="mt-5 border-t border-[#231d16]/20 pt-3 flex items-center justify-between text-sm text-[#1d1711]">
            <span className="font-medium">Kasa şifresi rakamı:</span>
            <span className="font-mono text-xl font-semibold tracking-widest">
              {note.codeDigit}
            </span>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="bg-[#1f1913] px-6 py-2.5 text-sm font-medium text-[#e8dfc8] transition-colors hover:bg-[#352b20]"
          >
            Notu Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
