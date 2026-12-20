import { MAP_HEIGHT, MAP_ROWS, MAP_WIDTH, MAP_WING_LABELS } from '../game/map';
import type { GameSnapshot } from '../game/types';
import { X } from 'lucide-react';

interface FloorPlanMapProps {
  snapshot: GameSnapshot;
  onClose: () => void;
}

export function FloorPlanMap({ snapshot, onClose }: FloorPlanMapProps) {
  const px = snapshot.playerNormX * MAP_WIDTH;
  const pz = snapshot.playerNormZ * MAP_HEIGHT;
  const deg = (-snapshot.playerYaw * 180) / Math.PI;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.88)' }}
    >
      <div
        className="relative w-full max-w-4xl border border-white/15 p-6 md:p-8"
        style={{ backgroundColor: '#111514' }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs text-[#c8a26b] tracking-wider">
              1987 Sanatoryum Kat Planı · {snapshot.wingName}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#e6e2da]">
              Kara Koğuş Yerleşimi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center border border-white/15 text-[#e6e2da] transition-colors hover:border-[#c8a26b] hover:text-[#c8a26b]"
            aria-label="Haritayı Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 aspect-[33/27] w-full max-h-[60vh] border border-white/10 bg-[#0b0f0e] p-2">
          <svg
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            className="h-full w-full"
            role="img"
            aria-label="Sanatoryum kat planı"
          >
            {/* Walkable tiles */}
            {MAP_ROWS.map((row, rz) =>
              row.split('').map((ch, rx) => {
                if (ch === '#') return null;
                const fill =
                  ch === 'M'
                    ? '#172529'
                    : ch === 'C'
                      ? '#251c1a'
                      : ch === 'A' || ch === 'O'
                        ? '#221b15'
                        : ch === 'G'
                          ? '#241f18'
                          : ch === 'H'
                            ? '#1f2624'
                            : '#161b1a';
                return (
                  <rect
                    key={`${rx}-${rz}`}
                    x={rx}
                    y={rz}
                    width={1.02}
                    height={1.02}
                    fill={fill}
                  />
                );
              })
            )}

            {/* Key locked/unlocked wing gate markers */}
            <rect x={4} y={6} width={1} height={0.45} fill={snapshot.fusesPlaced >= 4 ? '#4ade80' : '#c44235'} />
            <rect x={11} y={6} width={1} height={0.45} fill={snapshot.hasBrassKey ? '#4ade80' : '#c44235'} />
            <rect x={22} y={6} width={1} height={0.45} fill={snapshot.safeUnlocked ? '#4ade80' : '#c44235'} />
            <rect x={4} y={20} width={1} height={0.45} fill={snapshot.chapelCleansed ? '#4ade80' : '#c44235'} />
            <rect x={11} y={20} width={1} height={0.45} fill={snapshot.chapelCleansed ? '#4ade80' : '#c44235'} />
            <rect x={15} y={15.6} width={3} height={0.5} fill={snapshot.hasExitKey && snapshot.exitSwitchPulled ? '#4ade80' : '#d9382b'} />

            {/* Wing labels */}
            {MAP_WING_LABELS.map((wl) => (
              <text
                key={wl.name}
                x={wl.x * MAP_WIDTH}
                y={wl.z * MAP_HEIGHT}
                textAnchor="middle"
                fill="rgba(230, 226, 218, 0.72)"
                fontSize="0.88"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="600"
              >
                {wl.name}
              </text>
            ))}

            {/* Player direction arrow */}
            <g transform={`translate(${px}, ${pz}) rotate(${deg})`}>
              <polygon points="0,-0.78 0.45,0.52 0,0.22 -0.45,0.52" fill="#e6b873" />
            </g>
          </svg>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[#a5a096]">
          <div className="flex flex-wrap items-center gap-4">
            <span>Sarı ok: Konumun</span>
            <span aria-hidden="true">·</span>
            <span>Kırmızı çizgi: Kilitli kapı</span>
            <span aria-hidden="true">·</span>
            <span>Yeşil çizgi: Açık kapı</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#e6e2da] underline underline-offset-4 hover:text-[#c8a26b]"
          >
            Kapat (M / Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
