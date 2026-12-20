import * as THREE from 'three';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export interface TextureBundle {
  wallInstitutional: THREE.CanvasTexture;
  wallInstitutionalBump: THREE.CanvasTexture;
  wallMorgue: THREE.CanvasTexture;
  wallChapel: THREE.CanvasTexture;
  floorConcrete: THREE.CanvasTexture;
  floorConcreteRough: THREE.CanvasTexture;
  floorMorgue: THREE.CanvasTexture;
  floorWood: THREE.CanvasTexture;
  ceilingPlaster: THREE.CanvasTexture;
  doorSteel: THREE.CanvasTexture;
  lockerMetal: THREE.CanvasTexture;
  woodDark: THREE.CanvasTexture;
  faceMask: THREE.CanvasTexture;
  paperNote: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColor(tex: THREE.CanvasTexture, repeatX: number, repeatY: number, maxAniso: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(2, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function finalizeData(tex: THREE.CanvasTexture, repeatX: number, repeatY: number, maxAniso: number): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(2, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): TextureBundle {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Peeling institutional sanatorium wall (two-tone dado mint-olive & stained plaster)
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wctx = wallCanvas.getContext('2d')!;
  const rngW = createRng(101);

  wctx.fillStyle = '#6f7368';
  wctx.fillRect(0, 0, 512, 310);
  wctx.fillStyle = '#384640';
  wctx.fillRect(0, 310, 512, 202);

  // Subtle vertical grime & damp streaks
  for (let i = 0; i < 65; i++) {
    const x = rngW() * 512;
    const h = 80 + rngW() * 340;
    const w = 4 + rngW() * 26;
    const grad = wctx.createLinearGradient(x, 0, x, h);
    grad.addColorStop(0, `rgba(18, 22, 18, ${0.12 + rngW() * 0.22})`);
    grad.addColorStop(1, 'rgba(18, 22, 18, 0)');
    wctx.fillStyle = grad;
    wctx.fillRect(x, 0, w, h);
  }

  // Peeling paint patches
  for (let i = 0; i < 38; i++) {
    const x = rngW() * 512;
    const y = rngW() * 512;
    const r = 8 + rngW() * 32;
    wctx.fillStyle = rngW() > 0.5 ? 'rgba(42, 44, 38, 0.35)' : 'rgba(128, 126, 110, 0.22)';
    wctx.beginPath();
    wctx.ellipse(x, y, r, r * (0.4 + rngW() * 0.9), rngW() * Math.PI, 0, Math.PI * 2);
    wctx.fill();
  }

  // Dark dado chair rail & baseboard
  wctx.fillStyle = '#1f2623';
  wctx.fillRect(0, 302, 512, 14);
  wctx.fillStyle = '#171c1a';
  wctx.fillRect(0, 476, 512, 36);

  // Subtle plaster speckles
  for (let i = 0; i < 1800; i++) {
    const x = rngW() * 512;
    const y = rngW() * 512;
    const v = rngW() > 0.5 ? 255 : 0;
    wctx.fillStyle = `rgba(${v},${v},${v},0.05)`;
    wctx.fillRect(x, y, 2, 2);
  }

  const wallInstitutional = track(finalizeColor(new THREE.CanvasTexture(wallCanvas), 1, 1, maxAniso));

  // Bump map for institutional wall
  const wbCanvas = document.createElement('canvas');
  wbCanvas.width = 256;
  wbCanvas.height = 256;
  const wbCtx = wbCanvas.getContext('2d')!;
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  const rngWb = createRng(102);
  for (let i = 0; i < 2000; i++) {
    const g = Math.floor(95 + rngWb() * 65);
    wbCtx.fillStyle = `rgb(${g},${g},${g})`;
    wbCtx.fillRect(rngWb() * 256, rngWb() * 256, 2 + rngWb() * 3, 2 + rngWb() * 3);
  }
  wbCtx.fillStyle = '#d0d0d0';
  wbCtx.fillRect(0, 151, 256, 7);
  wbCtx.fillRect(0, 238, 256, 18);
  const wallInstitutionalBump = track(finalizeData(new THREE.CanvasTexture(wbCanvas), 1, 1, maxAniso));

  // 2. Morgue cold ceramic tiles wall
  const mwCanvas = document.createElement('canvas');
  mwCanvas.width = 512;
  mwCanvas.height = 512;
  const mctx = mwCanvas.getContext('2d')!;
  const rngMw = createRng(202);
  mctx.fillStyle = '#536267';
  mctx.fillRect(0, 0, 512, 512);
  const tileSize = 64;
  for (let y = 0; y < 512; y += tileSize) {
    for (let x = 0; x < 512; x += tileSize) {
      const shade = Math.floor((rngMw() - 0.5) * 18);
      mctx.fillStyle = `rgb(${92 + shade}, ${112 + shade}, ${118 + shade})`;
      mctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
      if (rngMw() < 0.14) {
        mctx.strokeStyle = 'rgba(20, 28, 30, 0.55)';
        mctx.lineWidth = 1.5;
        mctx.beginPath();
        mctx.moveTo(x + rngMw() * 20, y + rngMw() * 20);
        mctx.lineTo(x + 20 + rngMw() * 36, y + 20 + rngMw() * 36);
        mctx.stroke();
      }
    }
  }
  // Rust / dampness at bottom
  const mg = mctx.createLinearGradient(0, 340, 0, 512);
  mg.addColorStop(0, 'rgba(30, 24, 18, 0)');
  mg.addColorStop(1, 'rgba(36, 20, 14, 0.55)');
  mctx.fillStyle = mg;
  mctx.fillRect(0, 340, 512, 172);
  const wallMorgue = track(finalizeColor(new THREE.CanvasTexture(mwCanvas), 1, 1, maxAniso));

  // 3. Chapel aged dark stone wall
  const cwCanvas = document.createElement('canvas');
  cwCanvas.width = 512;
  cwCanvas.height = 512;
  const cctx = cwCanvas.getContext('2d')!;
  const rngCw = createRng(303);
  cctx.fillStyle = '#25211f';
  cctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 === 0 ? 0 : 64;
    for (let col = -1; col < 5; col++) {
      const x = col * 128 + offset;
      const y = row * 64;
      const v = Math.floor(42 + rngCw() * 28);
      cctx.fillStyle = `rgb(${v + 6}, ${v + 2}, ${v - 2})`;
      cctx.fillRect(x + 3, y + 3, 122, 58);
      for (let k = 0; k < 25; k++) {
        cctx.fillStyle = rngCw() > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(200,180,150,0.06)';
        cctx.fillRect(x + rngCw() * 122, y + rngCw() * 58, 6, 4);
      }
    }
  }
  const wallChapel = track(finalizeColor(new THREE.CanvasTexture(cwCanvas), 1, 1, maxAniso));

  // 4. Aged concrete corridor floor
  const fcCanvas = document.createElement('canvas');
  fcCanvas.width = 512;
  fcCanvas.height = 512;
  const fcCtx = fcCanvas.getContext('2d')!;
  const rngFc = createRng(404);
  fcCtx.fillStyle = '#373a36';
  fcCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const s = Math.floor((rngFc() - 0.5) * 14);
      fcCtx.fillStyle = `rgb(${55 + s}, ${57 + s}, ${53 + s})`;
      fcCtx.fillRect(x + 2, y + 2, 124, 124);
    }
  }
  // Scuffs & moisture blotches
  for (let i = 0; i < 65; i++) {
    const x = rngFc() * 512;
    const y = rngFc() * 512;
    const r = 12 + rngFc() * 48;
    const g = fcCtx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(14, 16, 15, ${0.14 + rngFc() * 0.2})`);
    g.addColorStop(1, 'rgba(14, 16, 15, 0)');
    fcCtx.fillStyle = g;
    fcCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const floorConcrete = track(finalizeColor(new THREE.CanvasTexture(fcCanvas), 1, 1, maxAniso));

  // Roughness map for concrete floor (subtle damp reflective puddles!)
  const frCanvas = document.createElement('canvas');
  frCanvas.width = 256;
  frCanvas.height = 256;
  const frCtx = frCanvas.getContext('2d')!;
  frCtx.fillStyle = '#c8c8c8';
  frCtx.fillRect(0, 0, 256, 256);
  const rngFr = createRng(405);
  for (let i = 0; i < 16; i++) {
    const x = rngFr() * 256;
    const y = rngFr() * 256;
    const r = 16 + rngFr() * 42;
    const g = frCtx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(42, 42, 42, 0.78)');
    g.addColorStop(1, 'rgba(200, 200, 200, 0)');
    frCtx.fillStyle = g;
    frCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const floorConcreteRough = track(finalizeData(new THREE.CanvasTexture(frCanvas), 1, 1, maxAniso));

  // 5. Cold checkerboard morgue floor
  const fmCanvas = document.createElement('canvas');
  fmCanvas.width = 512;
  fmCanvas.height = 512;
  const fmCtx = fmCanvas.getContext('2d')!;
  const rngFm = createRng(505);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const dark = (x + y) % 2 === 0;
      const n = Math.floor((rngFm() - 0.5) * 12);
      fmCtx.fillStyle = dark
        ? `rgb(${32 + n}, ${42 + n}, ${46 + n})`
        : `rgb(${96 + n}, ${112 + n}, ${116 + n})`;
      fmCtx.fillRect(x * 64 + 1, y * 64 + 1, 62, 62);
    }
  }
  const floorMorgue = track(finalizeColor(new THREE.CanvasTexture(fmCanvas), 1, 1, maxAniso));

  // 6. Dark worn library wood floor
  const fwCanvas = document.createElement('canvas');
  fwCanvas.width = 512;
  fwCanvas.height = 512;
  const fwCtx = fwCanvas.getContext('2d')!;
  const rngFw = createRng(606);
  fwCtx.fillStyle = '#2c2017';
  fwCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const base = 42 + Math.floor(rngFw() * 20);
    fwCtx.fillStyle = `rgb(${base + 14}, ${base}, ${base - 14})`;
    fwCtx.fillRect(0, y + 1, 512, 30);
    for (let k = 0; k < 18; k++) {
      fwCtx.fillStyle = 'rgba(18, 10, 6, 0.25)';
      fwCtx.fillRect(rngFw() * 512, y + rngFw() * 30, 40 + rngFw() * 90, 2);
    }
    fwCtx.fillStyle = '#140d09';
    fwCtx.fillRect(Math.floor(rngFw() * 512), y, 2, 32);
  }
  const floorWood = track(finalizeColor(new THREE.CanvasTexture(fwCanvas), 1, 1, maxAniso));

  // 7. Ceiling acoustic plaster tiles
  const clCanvas = document.createElement('canvas');
  clCanvas.width = 256;
  clCanvas.height = 256;
  const clCtx = clCanvas.getContext('2d')!;
  clCtx.fillStyle = '#2a2d2b';
  clCtx.fillRect(0, 0, 256, 256);
  clCtx.strokeStyle = '#151816';
  clCtx.lineWidth = 4;
  clCtx.strokeRect(2, 2, 124, 124);
  clCtx.strokeRect(130, 2, 124, 124);
  clCtx.strokeRect(2, 130, 124, 124);
  clCtx.strokeRect(130, 130, 124, 124);
  const rngCl = createRng(707);
  for (let i = 0; i < 12; i++) {
    clCtx.fillStyle = `rgba(18, 15, 12, ${0.12 + rngCl() * 0.2})`;
    clCtx.beginPath();
    clCtx.arc(rngCl() * 256, rngCl() * 256, 12 + rngCl() * 28, 0, Math.PI * 2);
    clCtx.fill();
  }
  const ceilingPlaster = track(finalizeColor(new THREE.CanvasTexture(clCanvas), 1, 1, maxAniso));

  // 8. Heavy riveted rusted steel door
  const dCanvas = document.createElement('canvas');
  dCanvas.width = 256;
  dCanvas.height = 512;
  const dCtx = dCanvas.getContext('2d')!;
  const rngD = createRng(808);
  dCtx.fillStyle = '#2c3032';
  dCtx.fillRect(0, 0, 256, 512);
  dCtx.strokeStyle = '#17191a';
  dCtx.lineWidth = 10;
  dCtx.strokeRect(16, 18, 224, 476);
  // Small wired glass window near top
  dCtx.fillStyle = '#0e161a';
  dCtx.fillRect(68, 72, 120, 130);
  dCtx.strokeStyle = '#40484c';
  dCtx.lineWidth = 2;
  for (let i = 0; i <= 120; i += 24) {
    dCtx.beginPath();
    dCtx.moveTo(68 + i, 72);
    dCtx.lineTo(68 + i, 202);
    dCtx.stroke();
  }
  for (let i = 0; i <= 130; i += 26) {
    dCtx.beginPath();
    dCtx.moveTo(68, 72 + i);
    dCtx.lineTo(188, 72 + i);
    dCtx.stroke();
  }
  // Rust blotches
  for (let i = 0; i < 35; i++) {
    dCtx.fillStyle = `rgba(92, 42, 22, ${0.18 + rngD() * 0.25})`;
    dCtx.beginPath();
    dCtx.ellipse(rngD() * 256, rngD() * 512, 8 + rngD() * 24, 14 + rngD() * 32, 0, 0, Math.PI * 2);
    dCtx.fill();
  }
  // Rivets
  dCtx.fillStyle = '#53585b';
  for (let y = 32; y < 490; y += 56) {
    dCtx.beginPath();
    dCtx.arc(28, y, 4, 0, Math.PI * 2);
    dCtx.arc(228, y, 4, 0, Math.PI * 2);
    dCtx.fill();
  }
  const doorSteel = track(finalizeColor(new THREE.CanvasTexture(dCanvas), 1, 1, maxAniso));

  // 9. Locker metal louvered texture
  const lCanvas = document.createElement('canvas');
  lCanvas.width = 256;
  lCanvas.height = 512;
  const lCtx = lCanvas.getContext('2d')!;
  lCtx.fillStyle = '#2d3b37';
  lCtx.fillRect(0, 0, 256, 512);
  lCtx.strokeStyle = '#141c1a';
  lCtx.lineWidth = 8;
  lCtx.strokeRect(10, 10, 236, 492);
  // Slit vents
  for (let i = 0; i < 6; i++) {
    const y = 78 + i * 24;
    lCtx.fillStyle = '#090d0c';
    lCtx.fillRect(46, y, 164, 10);
    lCtx.fillStyle = '#43544f';
    lCtx.fillRect(46, y + 10, 164, 3);
  }
  const lockerMetal = track(finalizeColor(new THREE.CanvasTexture(lCanvas), 1, 1, maxAniso));

  // 10. Dark oak furniture wood
  const woCanvas = document.createElement('canvas');
  woCanvas.width = 256;
  woCanvas.height = 256;
  const woCtx = woCanvas.getContext('2d')!;
  woCtx.fillStyle = '#332218';
  woCtx.fillRect(0, 0, 256, 256);
  const rngWo = createRng(909);
  for (let i = 0; i < 110; i++) {
    woCtx.fillStyle = rngWo() > 0.5 ? 'rgba(18, 10, 6, 0.28)' : 'rgba(84, 56, 36, 0.16)';
    woCtx.fillRect(0, rngWo() * 256, 256, 1 + rngWo() * 3);
  }
  const woodDark = track(finalizeColor(new THREE.CanvasTexture(woCanvas), 1, 1, maxAniso));

  // 11. Stalker eerie cracked porcelain mask face
  const fmFace = document.createElement('canvas');
  fmFace.width = 256;
  fmFace.height = 256;
  const ff = fmFace.getContext('2d')!;
  const fg = ff.createRadialGradient(128, 128, 18, 128, 128, 126);
  fg.addColorStop(0, '#cdc6b8');
  fg.addColorStop(0.75, '#8a8275');
  fg.addColorStop(1, '#26211d');
  ff.fillStyle = fg;
  ff.fillRect(0, 0, 256, 256);
  // Hollow black eye sockets
  ff.fillStyle = '#070505';
  ff.beginPath();
  ff.ellipse(88, 108, 22, 30, -0.1, 0, Math.PI * 2);
  ff.ellipse(168, 108, 22, 30, 0.1, 0, Math.PI * 2);
  ff.fill();
  // Dark weeping streaks under eyes
  ff.fillStyle = 'rgba(16, 10, 10, 0.72)';
  ff.fillRect(82, 128, 10, 68);
  ff.fillRect(162, 128, 10, 62);
  // Elongated dark mouth cavity
  ff.fillStyle = '#090606';
  ff.beginPath();
  ff.ellipse(128, 188, 26, 34, 0, 0, Math.PI * 2);
  ff.fill();
  // Cracks
  ff.strokeStyle = '#1b1613';
  ff.lineWidth = 2.5;
  ff.beginPath();
  ff.moveTo(112, 32);
  ff.lineTo(126, 86);
  ff.lineTo(148, 122);
  ff.lineTo(138, 160);
  ff.stroke();
  const faceMask = track(finalizeColor(new THREE.CanvasTexture(fmFace), 1, 1, maxAniso));

  // 12. Aged paper note texture
  const pnCanvas = document.createElement('canvas');
  pnCanvas.width = 256;
  pnCanvas.height = 256;
  const pn = pnCanvas.getContext('2d')!;
  pn.fillStyle = '#c8bc9e';
  pn.fillRect(0, 0, 256, 256);
  pn.strokeStyle = 'rgba(56, 46, 34, 0.35)';
  pn.lineWidth = 2;
  for (let y = 38; y < 228; y += 22) {
    pn.beginPath();
    pn.moveTo(28, y);
    pn.lineTo(224 - (y % 44), y);
    pn.stroke();
  }
  const paperNote = track(finalizeColor(new THREE.CanvasTexture(pnCanvas), 1, 1, maxAniso));

  return {
    wallInstitutional,
    wallInstitutionalBump,
    wallMorgue,
    wallChapel,
    floorConcrete,
    floorConcreteRough,
    floorMorgue,
    floorWood,
    ceilingPlaster,
    doorSteel,
    lockerMetal,
    woodDark,
    faceMask,
    paperNote,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
