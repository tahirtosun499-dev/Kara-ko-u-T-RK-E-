import { useEffect, useRef, useState } from 'react';

const MEADOW_IMG_URL = '/src/assets/images/ending_flower_meadow_1797757018145.jpg';

interface EndingCinematicProps {
  onTwitch: (intensity: number) => void;
  onHeadSnap: () => void;
  onComplete: () => void;
}

// Timed millisecond micro-twitch bursts (seconds) while the silhouette stands turned away
const TWITCH_WINDOWS: Array<{ start: number; end: number; tx: number; ty: number; rot: number; scale: number; intensity: number }> = [
  { start: 1.85, end: 1.92, tx: -10, ty: 2, rot: -4.5, scale: 1.03, intensity: 0.45 },
  { start: 2.55, end: 2.63, tx: 14, ty: -4, rot: 6.2, scale: 1.05, intensity: 0.58 },
  { start: 3.18, end: 3.25, tx: -18, ty: 3, rot: -8.0, scale: 1.07, intensity: 0.72 },
  { start: 3.72, end: 3.81, tx: 22, ty: -6, rot: 9.5, scale: 1.1, intensity: 0.85 },
  { start: 4.24, end: 4.31, tx: -20, ty: -9, rot: -11.0, scale: 1.12, intensity: 0.94 },
  { start: 4.68, end: 4.77, tx: 28, ty: 5, rot: 13.5, scale: 1.16, intensity: 1.0 },
  { start: 4.98, end: 5.05, tx: -26, ty: -8, rot: -12.0, scale: 1.18, intensity: 1.0 },
];

const HEAD_SNAP_START = 5.68;
const BLACKOUT_START = 5.87; // ~190ms head-turn snap window!
const COMPLETE_AT = 6.26;

interface ButterflySpec {
  id: number;
  left: string;
  top: string;
  dx: number;
  dy: number;
  speed: number;
  size: number;
  color: string;
}

const BUTTERFLIES: ButterflySpec[] = [
  { id: 1, left: '16%', top: '62%', dx: 38, dy: -22, speed: 1.2, size: 12, color: '#f6d46b' },
  { id: 2, left: '78%', top: '56%', dx: -44, dy: -18, speed: 0.95, size: 10, color: '#f3ede0' },
  { id: 3, left: '30%', top: '74%', dx: 26, dy: -28, speed: 1.5, size: 9, color: '#e59254' },
  { id: 4, left: '66%', top: '69%', dx: -30, dy: -24, speed: 1.35, size: 11, color: '#f5dc82' },
  { id: 5, left: '43%', top: '54%', dx: 22, dy: -14, speed: 1.05, size: 8, color: '#d7e6f5' },
  { id: 6, left: '84%', top: '76%', dx: -24, dy: -20, speed: 1.4, size: 8, color: '#f0b865' },
  { id: 7, left: '22%', top: '48%', dx: 18, dy: 14, speed: 0.85, size: 6, color: '#fff3c4' },
  { id: 8, left: '58%', top: '44%', dx: -20, dy: 12, speed: 1.15, size: 6, color: '#fff0bd' },
];

export function EndingCinematic({ onTwitch, onHeadSnap, onComplete }: EndingCinematicProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const firedTwitches = useRef<Set<number>>(new Set());
  const headSnapFired = useRef(false);
  const completedRef = useRef(false);

  const onTwitchRef = useRef(onTwitch);
  const onHeadSnapRef = useRef(onHeadSnap);
  const onCompleteRef = useRef(onComplete);
  onTwitchRef.current = onTwitch;
  onHeadSnapRef.current = onHeadSnap;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const start = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      setElapsed(t);

      TWITCH_WINDOWS.forEach((tw, idx) => {
        if (t >= tw.start && !firedTwitches.current.has(idx)) {
          firedTwitches.current.add(idx);
          onTwitchRef.current(tw.intensity);
        }
      });

      if (t >= HEAD_SNAP_START && !headSnapFired.current) {
        headSnapFired.current = true;
        onHeadSnapRef.current();
      }

      if (t >= COMPLETE_AT && !completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
        return;
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (elapsed >= BLACKOUT_START) {
    return <div className="fixed inset-0 z-50 bg-black" />;
  }

  const headSnapped = elapsed >= HEAD_SNAP_START;
  const activeTwitch = TWITCH_WINDOWS.find((tw) => elapsed >= tw.start && elapsed <= tw.end);
  const isSilencePause = elapsed >= 5.12 && elapsed < HEAD_SNAP_START;

  // Smooth camera creep forward down the dirt flower path
  const baseZoom = headSnapped
    ? 1.44
    : 1.0 + Math.min(1, elapsed / 5.1) * 0.24 + (isSilencePause ? 0.03 : 0);

  const silScale = headSnapped
    ? 1.72
    : 0.92 + Math.min(1, elapsed / 5.1) * 0.34 + (activeTwitch ? activeTwitch.scale - 1 : 0);

  const silTx = activeTwitch ? activeTwitch.tx : headSnapped ? (Math.random() - 0.5) * 16 : 0;
  const silTy = activeTwitch ? activeTwitch.ty : headSnapped ? -14 : 0;
  const silRot = activeTwitch ? activeTwitch.rot : headSnapped ? 2.5 : Math.sin(elapsed * 0.8) * 0.6;

  // Subtle fade from pitch dark hospital into bright sunlit meadow
  const wakeOpacity = Math.max(0, 1 - elapsed / 0.85);
  const brightness = headSnapped ? 0.52 : activeTwitch ? 0.72 : isSilencePause ? 0.88 : 1.02;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#d8e3c7]">
      {/* Sunlit Wildflower & Insect Meadow Backdrop */}
      <div
        className="absolute inset-0 will-change-transform"
        style={{
          transform: `scale(${baseZoom}) translate(${activeTwitch ? -activeTwitch.tx * 0.25 : 0}px, ${activeTwitch ? -activeTwitch.ty * 0.2 : 0}px)`,
          filter: `brightness(${brightness}) contrast(${headSnapped ? 1.45 : activeTwitch ? 1.25 : 1.02})`,
        }}
      >
        {!imgFailed ? (
          <img
            src={MEADOW_IMG_URL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="h-full w-full"
            style={{
              background:
                'linear-gradient(180deg, #9ec5db 0%, #e8dfb9 42%, #7d9645 58%, #3c5422 100%)',
            }}
          />
        )}

        {/* Delicate drifting butterflies & sunlit meadow insects */}
        {BUTTERFLIES.map((b) => {
          const flutter = elapsed * b.speed;
          const x = Math.sin(flutter) * b.dx;
          const y = Math.cos(flutter * 1.4) * b.dy;
          const flap = 0.45 + 0.55 * Math.abs(Math.sin(elapsed * (9 + b.id * 1.3)));
          return (
            <div
              key={b.id}
              className="pointer-events-none absolute will-change-transform"
              style={{
                left: b.left,
                top: b.top,
                transform: `translate(${x}px, ${y}px)`,
              }}
            >
              <svg width={b.size * 2} height={b.size * 1.4} viewBox="0 0 24 16" aria-hidden="true">
                <ellipse
                  cx="8"
                  cy="8"
                  rx={6 * flap}
                  ry="5"
                  fill={b.color}
                  opacity="0.9"
                />
                <ellipse
                  cx="16"
                  cy="8"
                  rx={6 * flap}
                  ry="5"
                  fill={b.color}
                  opacity="0.9"
                />
                <line x1="12" y1="4" x2="12" y2="12" stroke="#2c2419" strokeWidth="1.2" />
              </svg>
            </div>
          );
        })}

        {/* Indistinct, hazy pitch-black silhouette turned away on the sunlit dirt path */}
        <div
          className="pointer-events-none absolute left-1/2 bottom-[20%] -translate-x-1/2 will-change-transform"
          style={{
            transform: `translate(calc(-50% + ${silTx}px), ${silTy}px) scale(${silScale}) rotate(${silRot}deg)`,
            transformOrigin: '50% 95%',
          }}
        >
          <svg
            width="240"
            height="420"
            viewBox="0 0 240 420"
            className="overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <filter id="silhouette-blur" x="-35%" y="-25%" width="170%" height="150%">
                <feGaussianBlur stdDeviation={headSnapped ? '4.5' : activeTwitch ? '6.5' : '9.5'} />
              </filter>
              <filter id="silhouette-core" x="-25%" y="-20%" width="150%" height="140%">
                <feGaussianBlur stdDeviation={headSnapped ? '1.8' : '3.2'} />
              </filter>
            </defs>

            {/* Outer smoky indistinct shadow aura */}
            <g filter="url(#silhouette-blur)" opacity={headSnapped ? 0.98 : 0.82}>
              <ellipse cx="120" cy="396" rx="68" ry="18" fill="#060706" opacity="0.55" />
              <path
                d="M120,62 C92,62 76,88 80,122 C60,136 46,162 48,204 C50,248 64,292 60,390 L180,390 C176,292 190,248 192,204 C194,162 180,136 160,122 C164,88 148,62 120,62 Z"
                fill="#050506"
              />
            </g>

            {/* Pitch-black hunched torso & long motionless arms (back turned!) */}
            <g filter="url(#silhouette-core)" opacity="0.96">
              {/* Hunched tattered cloak back */}
              <path
                d="M120,118 C88,120 68,144 68,186 C68,236 78,288 70,392 L170,392 C162,288 172,236 172,186 C172,144 152,120 120,118 Z"
                fill="#040405"
              />
              {/* Drooping gaunt arms */}
              <path
                d="M72,142 C52,178 44,238 46,296 C47,308 58,312 62,298 C66,250 74,202 88,166 Z"
                fill="#050506"
              />
              <path
                d="M168,142 C188,178 196,238 194,296 C193,308 182,312 178,298 C174,250 166,202 152,166 Z"
                fill="#050506"
              />

              {/* Head & Neck — snaps violently 180deg toward viewer on HEAD_SNAP_START! */}
              <g
                style={{
                  transform: headSnapped
                    ? 'translate(0px, -6px) rotate(14deg) scale(1.18)'
                    : activeTwitch
                      ? `rotate(${activeTwitch.rot * 1.4}deg)`
                      : 'rotate(0deg)',
                  transformOrigin: '120px 124px',
                }}
              >
                <ellipse cx="120" cy="86" rx="28" ry="38" fill="#040405" />
                <rect x="108" y="108" width="24" height="22" fill="#040405" />

                {/* ONLY visible in the final ~190ms millisecond head-turn snap */}
                {headSnapped && (
                  <>
                    <ellipse cx="109" cy="84" rx="5.5" ry="7.5" fill="#f7f4ec" opacity="0.96" />
                    <ellipse cx="131" cy="84" rx="5.5" ry="7.5" fill="#f7f4ec" opacity="0.96" />
                    <circle cx="109" cy="85" r="2.2" fill="#060202" />
                    <circle cx="131" cy="85" r="2.2" fill="#060202" />
                    <ellipse cx="120" cy="103" rx="6.5" ry="11" fill="#e6ddd0" opacity="0.82" />
                  </>
                )}
              </g>
            </g>
          </svg>
        </div>
      </div>

      {/* Brief harsh flash on millisecond twitch frames */}
      {activeTwitch && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            backgroundColor: 'rgba(18, 8, 8, 0.24)',
          }}
        />
      )}

      {/* Brief bright daylight-blinding snap & crimson edge on the final head turn */}
      {headSnapped && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at center, rgba(255,255,255,0.12) 0%, rgba(90,6,6,0.68) 90%)',
          }}
        />
      )}

      {/* Smooth opening reveal from the dark hospital exit door */}
      {wakeOpacity > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 bg-[#07090c]"
          style={{ opacity: wakeOpacity }}
        />
      )}
    </div>
  );
}
