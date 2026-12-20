/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import {
  Battery,
  Flame,
  Flashlight,
  KeyRound,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { EndingCinematic } from './components/EndingCinematic';
import { FloorPlanMap } from './components/FloorPlanMap';
import { KeypadModal } from './components/KeypadModal';
import { NoteModal } from './components/NoteModal';
import { KaraKogusEngine } from './game/engine';
import { formatTime, TOTAL_CANDLES, TOTAL_FUSES, TOTAL_NOTES } from './game/story';
import type { GameSnapshot } from './game/types';

const JUMPSCARE_IMG_URL = '/src/assets/images/jumpscare_monster_face_1797743818047.jpg';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KaraKogusEngine | null>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [scareImgFailed, setScareImgFailed] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new KaraKogusEngine(el, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const dangerOpacity = snap ? Math.min(0.68, snap.dangerLevel * 0.58 + (snap.isChased ? 0.22 : 0)) : 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#07090c] text-[#e6e2da]">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Atmospheric Film Grain & Base Vignette */}
      <div className="pointer-events-none fixed inset-0 z-10 horror-grain" />
      <div className="pointer-events-none fixed inset-0 z-10 vignette-base" />

      {/* Dynamic Crimson Tension Wash (Stalker Proximity & Chase) */}
      <div
        className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-200"
        style={{
          opacity: dangerOpacity,
          background:
            'radial-gradient(ellipse at center, transparent 32%, rgba(120, 18, 16, 0.42) 78%, rgba(88, 10, 10, 0.85) 100%)',
        }}
      />

      {/* Steel Locker Louvered Slits when Hiding */}
      {snap?.phase === 'playing' && snap.isHiding && (
        <>
          <div className="pointer-events-none fixed inset-0 z-10 locker-slits" />
          <div className="pointer-events-none fixed inset-0 z-10 locker-frame" />
        </>
      )}

      {/* Lightweight VHS Analog Glitch Tear Bar (zero GPU cost, CSS transform only) */}
      {snap?.phase === 'playing' && snap.vhsGlitchActive && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-30 h-20 vhs-tear-bar" />
      )}

      {/* ---------------- TITLE SCREEN ---------------- */}
      {snap?.phase === 'title' && (
        <div
          className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-16"
          style={{
            background:
              'linear-gradient(95deg, rgba(6, 8, 11, 0.92) 0%, rgba(6, 8, 11, 0.62) 48%, rgba(6, 8, 11, 0.18) 100%)',
          }}
        >
          {/* Minimal Top Strip */}
          <div className="flex items-center justify-between gap-4">
            <span className="font-display text-sm tracking-[0.22em] text-[#c8a26b] whitespace-nowrap">
              Kara Koğuş
            </span>
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-1 border border-white/15 p-0.5 text-[11px]">
                {([
                  ['low', 'Akıcı'],
                  ['medium', 'Orta'],
                  ['high', 'Yüksek'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => engineRef.current?.setGraphicsQuality(mode)}
                    className={`px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                      snap.graphicsQuality === mode
                        ? 'bg-[#c8a26b] text-[#0b0d0f] font-semibold'
                        : 'text-[#b5afa4] hover:text-[#e6e2da]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="flex h-10 items-center gap-2 border border-white/15 px-4 text-xs text-[#e6e2da] transition-colors hover:border-[#c8a26b] whitespace-nowrap"
                aria-label={snap.muted ? 'Sesi Aç' : 'Sesi Kapat'}
              >
                {snap.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>{snap.muted ? 'Sessiz' : 'Ses Açık'}</span>
              </button>
            </div>
          </div>

          {/* Center-Left Editorial Focal Anchor */}
          <div className="max-w-xl">
            <p className="text-xs tracking-[0.14em] text-[#c8a26b]">
              1987 Sanatoryum Kayıtları
            </p>
            <h1 className="mt-3 font-display text-5xl font-semibold tracking-wide text-[#f0ece3] md:text-7xl [text-wrap:balance]">
              Kara Koğuş
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#c6c0b6]">
              Işıkların kesildiği gece beş mühürü çöz, koridorda dolaşan Gölge&apos;den dolaplara saklanarak kaç ve ani korkulara rağmen çıkışı aç.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9c968b]">
              <span>Beş Bölüm</span>
              <span aria-hidden="true">·</span>
              <span>15–20 Dakika</span>
              <span aria-hidden="true">·</span>
              <span>Ani Korku ve Müzik</span>
              {snap.bestTimeSeconds !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#c8a26b]">
                    En İyi {formatTime(snap.bestTimeSeconds)}
                  </span>
                </>
              )}
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="flex h-12 items-center gap-2.5 bg-[#c8a26b] px-8 text-sm font-semibold text-[#0b0d0f] transition-colors hover:bg-[#dfb982] whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Oyuna Başla</span>
              </button>

              {snap.hasCheckpoint && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.continueFromCheckpoint()}
                  className="text-sm font-medium text-[#e6e2da] underline underline-offset-8 decoration-white/30 transition-colors hover:text-[#c8a26b] hover:decoration-[#c8a26b] whitespace-nowrap"
                >
                  Kayıttan Devam Et
                </button>
              )}
            </div>
          </div>

          {/* Quiet Bottom Control Guide */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-[#9c968b]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>WASD: Hareket</span>
              <span>Shift: Koş</span>
              <span>C: Eğil</span>
              <span>F: Fener</span>
              <span>E: Etkileşim / Saklan</span>
              <span>M: Harita</span>
            </div>
            <span>Kulaklık önerilir</span>
          </div>
        </div>
      )}

      {/* ---------------- PLAYING HUD ---------------- */}
      {snap?.phase === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 md:p-7">
          {/* Top Bar: Objective Left · Utility Right */}
          <div className="flex items-start justify-between gap-6">
            <div className="max-w-md">
              <div className="flex items-center gap-2 text-xs text-[#c8a26b]">
                <span>{snap.actTitle}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#b5afa4]">{snap.wingName}</span>
              </div>
              <p className="mt-1 text-sm font-medium text-[#f0ece3]">
                {snap.objectiveText}
              </p>
            </div>

            <div className="pointer-events-auto flex items-center gap-4">
              {/* Unboxed analog VHS timestamp */}
              <span className="hidden sm:inline font-mono text-[11px] tabular-nums tracking-wider text-[#d94b42]/80">
                KAYIT · 19 KAS 1987
              </span>
              {/* Unboxed elapsed timer */}
              <span className="font-mono text-sm tabular-nums text-[#e6e2da]/90">
                {formatTime(snap.elapsedSeconds)}
              </span>

              {/* Flashlight battery thin meter */}
              <div className="hidden sm:flex items-center gap-2 text-xs font-mono tabular-nums text-[#c6c0b6]">
                <Battery className={`h-4 w-4 ${snap.battery < 25 ? 'text-[#d9534f]' : 'text-[#c8a26b]'}`} />
                <div className="h-[3px] w-14 bg-white/15">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${snap.battery}%`,
                      backgroundColor: snap.battery < 25 ? '#d9534f' : '#c8a26b',
                    }}
                  />
                </div>
                <span>{snap.battery}%</span>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.toggleMap()}
                className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#0a0d10]/80 text-[#e6e2da] hover:border-[#c8a26b]"
                aria-label="Kat Planı Haritası"
                title="Harita (M)"
              >
                <MapIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#0a0d10]/80 text-[#e6e2da] hover:border-[#c8a26b]"
                aria-label={snap.muted ? 'Sesi Aç' : 'Sesi Kapat'}
                title="Ses (V)"
              >
                {snap.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.pauseGame()}
                className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#0a0d10]/80 text-[#e6e2da] hover:border-[#c8a26b]"
                aria-label="Duraklat"
                title="Duraklat (Esc)"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Center Crosshair Dot & Chase Warning */}
          {!snap.isHiding && (
            <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="h-1.5 w-1.5 rounded-full bg-[#e6e2da]/70" />
            </div>
          )}

          {/* Toast Notification */}
          {snap.toastMessage && (
            <div className="pointer-events-none fixed left-1/2 top-24 -translate-x-1/2 border border-white/15 bg-[#0b0e12]/90 px-5 py-2.5 text-center text-sm text-[#f0ece3]">
              {snap.toastMessage}
            </div>
          )}

          {/* Bottom Strip: Inventory Left · Prompt Center · Stamina Right */}
          <div className="flex flex-col gap-3">
            {/* Interaction Prompt */}
            {snap.interactPrompt && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerInteract()}
                  className="pointer-events-auto border border-[#c8a26b]/55 bg-[#0b0e12]/90 px-5 py-2 text-sm font-medium text-[#f5efe2] transition-colors hover:bg-[#191f24]"
                >
                  {snap.interactPrompt}
                </button>
              </div>
            )}

            <div className="flex items-end justify-between gap-4">
              {/* Unboxed minimal inventory counters */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#cfc9bd]">
                <span className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-[#c8a26b]" />
                  {snap.fusesPlaced >= TOTAL_FUSES ? 'Güç Açık' : `Sigorta ${snap.fusesCollected}/${TOTAL_FUSES}`}
                </span>
                <span className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#c8a26b]" />
                  {snap.exitSwitchPulled
                    ? 'Şalter Açık'
                    : snap.hasExitKey
                      ? 'Çıkış Anahtarı'
                      : snap.hasMorgueDrawerKey
                        ? 'Morg Anahtarı'
                        : snap.hasBrassKey
                          ? 'Pirinç Anahtar'
                          : 'Anahtar Yok'}
                </span>
                <span className="flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-[#c8a26b]" />
                  {snap.chapelCleansed ? 'Mühür Açık' : `Mum ${snap.candlesCollected}/${TOTAL_CANDLES}`}
                </span>
                <span className="flex items-center gap-1.5">
                  <ScrollText className="h-3.5 w-3.5 text-[#c8a26b]" />
                  {snap.notesRead.length}/{TOTAL_NOTES}
                </span>
              </div>

              {/* Stamina hairline bar + pointer-lock hint */}
              <div className="flex flex-col items-end gap-1.5">
                {snap.stamina < 98 && (
                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#c6c0b6]">
                    <span>Nefes</span>
                    <div className="h-[2px] w-24 bg-white/15">
                      <div
                        className="h-full bg-[#e6e2da]"
                        style={{ width: `${snap.stamina}%` }}
                      />
                    </div>
                  </div>
                )}
                {!snap.isPointerLocked && (
                  <span className="hidden md:inline text-[11px] text-[#a6a095]">
                    Bakmak için ekrana tıkla veya sürükle
                  </span>
                )}
              </div>
            </div>

            {/* Compact Touch Controls for mobile viewports */}
            <div className="pointer-events-auto flex items-center justify-between pt-2 md:hidden">
              <div className="grid grid-cols-3 gap-1.5">
                <div />
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput('KeyW', true)}
                  onPointerUp={() => engineRef.current?.setVirtualInput('KeyW', false)}
                  onPointerLeave={() => engineRef.current?.setVirtualInput('KeyW', false)}
                  className="h-11 w-11 border border-white/20 bg-[#0b0e12]/80 text-xs"
                >
                  İleri
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput('KeyA', true)}
                  onPointerUp={() => engineRef.current?.setVirtualInput('KeyA', false)}
                  onPointerLeave={() => engineRef.current?.setVirtualInput('KeyA', false)}
                  className="h-11 w-11 border border-white/20 bg-[#0b0e12]/80 text-xs"
                >
                  Sol
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput('KeyS', true)}
                  onPointerUp={() => engineRef.current?.setVirtualInput('KeyS', false)}
                  onPointerLeave={() => engineRef.current?.setVirtualInput('KeyS', false)}
                  className="h-11 w-11 border border-white/20 bg-[#0b0e12]/80 text-xs"
                >
                  Geri
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput('KeyD', true)}
                  onPointerUp={() => engineRef.current?.setVirtualInput('KeyD', false)}
                  onPointerLeave={() => engineRef.current?.setVirtualInput('KeyD', false)}
                  className="h-11 w-11 border border-white/20 bg-[#0b0e12]/80 text-xs"
                >
                  Sağ
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleFlashlight()}
                  className="flex h-11 w-11 items-center justify-center border border-white/20 bg-[#0b0e12]/80"
                  aria-label="Fener"
                >
                  <Flashlight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerInteract()}
                  className="h-11 border border-[#c8a26b] bg-[#c8a26b]/20 px-4 text-xs font-semibold text-[#f5efe2]"
                >
                  E
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- PAUSED / SETTINGS ---------------- */}
      {snap?.phase === 'paused' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(5, 7, 10, 0.85)' }}
        >
          <div
            className="w-full max-w-md border border-white/15 p-8"
            style={{ backgroundColor: '#101417' }}
          >
            <p className="text-xs text-[#c8a26b]">Duraklatıldı · {snap.actTitle}</p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[#f0ece3]">
              Kara Koğuş
            </h2>

            <div className="mt-6 space-y-5 border-t border-white/10 pt-5">
              <div>
                <div className="flex items-center justify-between text-xs text-[#c6c0b6]">
                  <label htmlFor="music-vol">Müzik Sesi</label>
                  <span className="font-mono tabular-nums">{Math.round(snap.musicVolume * 100)}%</span>
                </div>
                <input
                  id="music-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={snap.musicVolume}
                  onChange={(e) => engineRef.current?.setMusicVolume(Number(e.target.value))}
                  className="horror-slider mt-2 w-full"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-[#c6c0b6]">
                  <label htmlFor="sfx-vol">Efekt Sesi</label>
                  <span className="font-mono tabular-nums">{Math.round(snap.sfxVolume * 100)}%</span>
                </div>
                <input
                  id="sfx-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={snap.sfxVolume}
                  onChange={(e) => engineRef.current?.setSfxVolume(Number(e.target.value))}
                  className="horror-slider mt-2 w-full"
                />
              </div>

              <div>
                <p className="text-xs text-[#c6c0b6]">Grafik Modu</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {([
                    ['low', 'Akıcı'],
                    ['medium', 'Orta'],
                    ['high', 'Yüksek'],
                  ] as const).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => engineRef.current?.setGraphicsQuality(mode)}
                      className={`h-9 border text-xs font-medium transition-colors ${
                        snap.graphicsQuality === mode
                          ? 'border-[#c8a26b] bg-[#c8a26b] text-[#0b0d0f]'
                          : 'border-white/15 text-[#c6c0b6] hover:border-white/35'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.resumeGame()}
                className="h-11 w-full bg-[#c8a26b] text-sm font-semibold text-[#0b0d0f] hover:bg-[#dfb982]"
              >
                Oyuna Dön
              </button>
              {snap.hasCheckpoint && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.continueFromCheckpoint()}
                  className="h-11 w-full border border-white/15 text-sm text-[#e6e2da] hover:border-[#c8a26b]"
                >
                  Son Kayıttan Başla
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="h-10 w-full text-xs text-[#a59f94] hover:text-[#e6e2da]"
              >
                Ana Menüye Dön
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- NOTE / KEYPAD / MAP MODALS ---------------- */}
      {snap?.phase === 'note' && snap.activeNote && (
        <NoteModal note={snap.activeNote} onClose={() => engineRef.current?.closeOverlay()} />
      )}

      {snap?.phase === 'keypad' && (
        <KeypadModal
          discoveredDigits={snap.safeCodeDigits}
          onSubmit={(code) => engineRef.current?.submitKeypadCode(code) ?? false}
          onClose={() => engineRef.current?.closeOverlay()}
        />
      )}

      {snap?.phase === 'map' && (
        <FloorPlanMap snapshot={snap} onClose={() => engineRef.current?.closeOverlay()} />
      )}

      {/* ---------------- JUMPSCARE (Unexpected & Capture) ---------------- */}
      {(snap?.phase === 'jumpscare' || (snap?.phase === 'playing' && snap.unexpectedScareActive)) && (
        <div
          key={snap.phase === 'jumpscare' ? 'fatal' : `scare-${snap.unexpectedScareId}`}
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-[#0b0202]"
        >
          {!scareImgFailed ? (
            <img
              src={JUMPSCARE_IMG_URL}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setScareImgFailed(true)}
              className="jumpscare-shake h-full w-full object-cover opacity-95"
            />
          ) : (
            <svg
              viewBox="0 0 200 200"
              className="jumpscare-shake h-[85vh] w-[85vh]"
              aria-hidden="true"
            >
              <ellipse cx="100" cy="100" rx="58" ry="82" fill="#d8cfc0" />
              <ellipse cx="76" cy="84" rx="14" ry="20" fill="#090303" />
              <ellipse cx="124" cy="84" rx="14" ry="20" fill="#090303" />
              <circle cx="76" cy="86" r="3" fill="#ff3b2f" />
              <circle cx="124" cy="86" r="3" fill="#ff3b2f" />
              <ellipse cx="100" cy="138" rx="18" ry="30" fill="#090303" />
            </svg>
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, rgba(180,20,18,0.12) 0%, rgba(120,8,8,0.72) 88%)',
            }}
          />
        </div>
      )}

      {/* ---------------- FLOWER MEADOW ENDING CINEMATIC ---------------- */}
      {snap?.phase === 'ending_cinematic' && (
        <EndingCinematic
          onTwitch={(intensity) => engineRef.current?.playEndingTwitch(intensity)}
          onHeadSnap={() => engineRef.current?.playEndingHeadSnap()}
          onComplete={() => engineRef.current?.completeEndingCinematic()}
        />
      )}

      {/* ---------------- GAME OVER ---------------- */}
      {snap?.phase === 'gameover' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(12, 4, 4, 0.92)' }}
        >
          <div className="max-w-md text-center">
            <p className="text-xs tracking-[0.2em] text-[#c45649]">
              Gölge Seni Yakaladı
            </p>
            <h2 className="mt-3 font-display text-4xl font-semibold text-[#f0ece3] md:text-5xl">
              Karanlıkta Kayboldun
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#b9b0a6]">
              Koridorlarda koşarken çıkardığın her ses onu çağırıyor. Yaklaştığında en yakın metal dolaba girip ışığını kapat.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs font-mono tabular-nums text-[#9c948b]">
              <span>Süre {formatTime(snap.elapsedSeconds)}</span>
              <span aria-hidden="true">·</span>
              <span>Bölüm {snap.act}/5</span>
              <span aria-hidden="true">·</span>
              <span>Not {snap.notesRead.length}/{TOTAL_NOTES}</span>
              <span aria-hidden="true">·</span>
              <span>Ani Korku {snap.jumpscareCount}</span>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              {snap.hasCheckpoint && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.continueFromCheckpoint()}
                  className="flex h-12 items-center gap-2 bg-[#c8a26b] px-7 text-sm font-semibold text-[#0b0d0f] hover:bg-[#dfb982]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Kayıttan Devam Et</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="h-12 border border-white/20 px-6 text-sm text-[#e6e2da] hover:border-[#c8a26b]"
              >
                Baştan Başla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- VICTORY ---------------- */}
      {snap?.phase === 'victory' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-6"
          style={{
            background:
              'linear-gradient(180deg, rgba(16, 22, 24, 0.94) 0%, rgba(7, 9, 12, 0.97) 100%)',
          }}
        >
          <div className="max-w-lg text-center">
            <p className="text-xs tracking-[0.2em] text-[#c8a26b]">
              Kayıt Sonlandırıldı · Şafak Vakti
            </p>
            <h2 className="mt-3 font-display text-4xl font-semibold text-[#f0ece3] md:text-5xl">
              Kara Koğuş&apos;tan Kurtuldun... mu?
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#beb7ab]">
              Çiçeklerin arasında bir anlığına huzuru bulduğunu sandın. Ama arkası dönük olan siluet kafasını çevirdiği salisede kayıt kesildi.
            </p>

            <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-white/10 py-5 font-mono tabular-nums">
              <div>
                <p className="text-[11px] font-sans text-[#9c968b]">Tamamlama Süresi</p>
                <p className="mt-1 text-xl text-[#e6c48a]">{formatTime(snap.elapsedSeconds)}</p>
              </div>
              <div>
                <p className="text-[11px] font-sans text-[#9c968b]">Bulunan Notlar</p>
                <p className="mt-1 text-xl text-[#e6e2da]">{snap.notesRead.length}/{TOTAL_NOTES}</p>
              </div>
              <div>
                <p className="text-[11px] font-sans text-[#9c968b]">Atlatılan Takip</p>
                <p className="mt-1 text-xl text-[#e6e2da]">{snap.scaresSurvived}</p>
              </div>
              <div>
                <p className="text-[11px] font-sans text-[#9c968b]">Ani Korku</p>
                <p className="mt-1 text-xl text-[#e6e2da]">{snap.jumpscareCount}</p>
              </div>
            </div>

            {snap.bestTimeSeconds !== null && (
              <p className="mt-4 text-xs font-mono tabular-nums text-[#9c968b]">
                En iyi süre: {formatTime(snap.bestTimeSeconds)}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="h-12 bg-[#c8a26b] px-8 text-sm font-semibold text-[#0b0d0f] hover:bg-[#dfb982]"
              >
                Tekrar Oyna
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="h-12 border border-white/20 px-6 text-sm text-[#e6e2da] hover:border-[#c8a26b]"
              >
                Ana Menü
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
