import * as THREE from 'three';
import type { TextureBundle } from './textures';

let sharedGlowTex: THREE.CanvasTexture | null = null;

export function getSharedGlowTexture(): THREE.CanvasTexture {
  if (sharedGlowTex) return sharedGlowTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.10)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedGlowTex = tex;
  return tex;
}

export function createGlowSprite(color: number, scale: number, opacity = 0.65): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getSharedGlowTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  return sprite;
}

export function disposeSharedGlowTexture(): void {
  if (sharedGlowTex) {
    sharedGlowTex.dispose();
    sharedGlowTex = null;
  }
}

export interface StalkerRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  eyeGlow: THREE.Sprite;
}

// Composite 10+ part gaunt humanoid stalker ("Gölge" / "Hasta 19")
// Uses lightweight additive glow sprite instead of extra PointLight for smooth 60 FPS
export function createStalkerModel(textures: TextureBundle): StalkerRig {
  const group = new THREE.Group();

  const coatMat = new THREE.MeshLambertMaterial({
    color: 0x111316,
  });
  const limbMat = new THREE.MeshLambertMaterial({
    color: 0x1a1c1e,
  });
  const skinMat = new THREE.MeshLambertMaterial({
    color: 0x9b9284,
  });
  const maskMat = new THREE.MeshLambertMaterial({
    map: textures.faceMask,
    emissive: 0x3b2c25,
    emissiveIntensity: 0.72,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xe63f32 });

  // Long tattered lower coat / cloak silhouette (primary)
  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 1.25, 10), coatMat);
  cloak.position.y = 0.96;
  group.add(cloak);

  // Gaunt hunched torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.85, 8), coatMat);
  torso.position.set(0, 1.66, 0.05);
  torso.rotation.x = 0.18;
  group.add(torso);

  // Bony broad shoulders collar
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.26), limbMat);
  shoulders.position.set(0, 2.02, 0.1);
  shoulders.rotation.x = 0.14;
  group.add(shoulders);

  // Articulated crooked neck + mask head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.12, 0.16);
  group.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.26, 7), skinMat);
  neck.position.set(0, 0.08, 0.04);
  neck.rotation.x = 0.28;
  headGroup.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skinMat);
  skull.scale.set(0.86, 1.18, 0.95);
  skull.position.set(0, 0.28, 0.08);
  headGroup.add(skull);

  // Curved porcelain mask plate facing +Z
  const maskPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), maskMat);
  maskPlate.position.set(0, 0.27, 0.275);
  headGroup.add(maskPlate);

  // Tiny eerie red ember glints deep inside hollow sockets
  const eyeGeo = new THREE.SphereGeometry(0.017, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, glintMat);
  eyeL.position.set(-0.055, 0.305, 0.272);
  const eyeR = new THREE.Mesh(eyeGeo, glintMat);
  eyeR.position.set(0.055, 0.305, 0.272);
  headGroup.add(eyeL, eyeR);

  // Wispy dark hood/hair strands
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 8), coatMat);
  hood.position.set(0, 0.44, -0.02);
  hood.rotation.x = -0.35;
  headGroup.add(hood);

  // Cheap additive crimson aura sprite instead of a real-time PointLight
  const eyeGlow = createGlowSprite(0xa82820, 1.35, 0.48);
  eyeGlow.position.set(0, 0.27, 0.36);
  headGroup.add(eyeGlow);

  // Elongated arms with gaunt clawed forearms
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 1.98, 0.1);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.62, 6), coatMat);
    upper.position.y = -0.31;
    arm.add(upper);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.66, 6), skinMat);
    forearm.position.set(0, -0.82, 0.08);
    forearm.rotation.x = -0.22;
    arm.add(forearm);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.04), skinMat);
    hand.position.set(0, -1.16, 0.15);
    arm.add(hand);

    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  group.add(leftArm, rightArm);

  // Elongated stalking legs (bottom-center flush with ground y=0)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0.92, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.92, 6), limbMat);
    shin.position.y = -0.46;
    leg.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.28), coatMat);
    foot.position.set(0, -0.88, 0.06);
    leg.add(foot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  group.add(leftLeg, rightLeg);

  return { group, headGroup, leftArm, rightArm, leftLeg, rightLeg, eyeGlow };
}

export function createLockerMesh(textures: TextureBundle): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({
    color: 0x26312e,
  });
  const doorMat = new THREE.MeshLambertMaterial({
    map: textures.lockerMetal,
  });
  const brassMat = new THREE.MeshLambertMaterial({
    color: 0x9b8252,
  });

  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.38, 0.88), bodyMat);
  shell.position.y = 1.19;
  g.add(shell);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.24, 0.05), doorMat);
  door.position.set(0, 1.19, 0.44);
  g.add(door);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.06), brassMat);
  handle.position.set(0.32, 1.18, 0.48);
  g.add(handle);

  const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.94), bodyMat);
  topCap.position.y = 2.41;
  g.add(topCap);

  return g;
}

export interface GeneratorStationRig {
  group: THREE.Group;
  bulbs: THREE.Mesh[];
  glowSprite: THREE.Sprite;
}

export function createGeneratorStation(): GeneratorStationRig {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshLambertMaterial({
    color: 0x2e3336,
  });
  const trimMat = new THREE.MeshLambertMaterial({
    color: 0x5c4728,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.85, 1.2), steelMat);
  base.position.y = 0.925;
  g.add(base);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.7, 8), steelMat);
  pipe.position.set(0.85, 1.9, -0.35);
  g.add(pipe);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.72, 0.08), trimMat);
  panel.position.set(-0.15, 1.22, 0.62);
  g.add(panel);

  const bulbs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xcc3322 })
    );
    bulb.position.set(-0.58 + i * 0.29, 1.38, 0.68);
    g.add(bulb);
    bulbs.push(bulb);
  }

  const glowSprite = createGlowSprite(0xe05832, 3.2, 0.52);
  glowSprite.position.set(0, 1.55, 0.95);
  g.add(glowSprite);

  return { group: g, bulbs, glowSprite };
}

export function createArchiveSafe(): THREE.Group {
  const g = new THREE.Group();
  const darkSteel = new THREE.MeshLambertMaterial({
    color: 0x1e2226,
  });
  const brass = new THREE.MeshLambertMaterial({
    color: 0xc29e63,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.55, 0.95), darkSteel);
  body.position.y = 0.775;
  g.add(body);

  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), brass);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, 0.96, 0.5);
  g.add(dial);

  const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.06), brass);
  keypad.position.set(0.32, 0.96, 0.49);
  g.add(keypad);

  const glow = createGlowSprite(0xd9a857, 2.4, 0.48);
  glow.position.set(0, 1.25, 0.75);
  g.add(glow);

  return g;
}

export interface ChapelAltarRig {
  group: THREE.Group;
  candles: THREE.Group[];
  glowSprite: THREE.Sprite;
}

export function createChapelAltar(textures: TextureBundle): ChapelAltarRig {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({
    map: textures.wallChapel,
  });
  const clothMat = new THREE.MeshLambertMaterial({
    color: 0x451a19,
  });
  const brassMat = new THREE.MeshLambertMaterial({
    color: 0xb69458,
  });
  const waxMat = new THREE.MeshLambertMaterial({
    color: 0xd9cbb0,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb857 });

  const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 1.8), stoneMat);
  step.position.y = 0.12;
  g.add(step);

  const table = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.05, 1.05), stoneMat);
  table.position.y = 0.76;
  g.add(table);

  const runner = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 1.12), clothMat);
  runner.position.y = 1.3;
  g.add(runner);

  const woodMat = new THREE.MeshLambertMaterial({ map: textures.woodDark, });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.14), woodMat);
  crossV.position.set(0, 2.1, -0.45);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.14), woodMat);
  crossH.position.set(0, 2.55, -0.45);
  g.add(crossV, crossH);

  const candles: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const cg = new THREE.Group();
    cg.position.set(-0.88 + i * 0.44, 1.3, 0);

    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.14, 8), brassMat);
    holder.position.y = 0.07;
    cg.add(holder);

    const candleBody = new THREE.Group();
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.34, 7), waxMat);
    wax.position.y = 0.3;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 5), flameMat);
    flame.position.y = 0.54;
    candleBody.add(wax, flame);
    candleBody.visible = false;
    cg.add(candleBody);

    g.add(cg);
    candles.push(candleBody);
  }

  const glowSprite = createGlowSprite(0xffa64a, 3.8, 0.45);
  glowSprite.position.set(0, 1.9, 0.45);
  g.add(glowSprite);

  return { group: g, candles, glowSprite };
}

export function createHospitalBed(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshLambertMaterial({
    color: 0x454d4e,
  });
  const sheetMat = new THREE.MeshLambertMaterial({
    color: 0x7c7b72,
  });
  const pillowMat = new THREE.MeshLambertMaterial({
    color: 0x918d82,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 2.25), metalMat);
  frame.position.y = 0.56;
  g.add(frame);

  const legOffsets: Array<[number, number]> = [
    [-0.5, -1.04],
    [0.5, -1.04],
    [-0.5, 1.04],
    [0.5, 1.04],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 6), metalMat);
    leg.position.set(lx, 0.28, lz);
    g.add(leg);
  }

  const headBoard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.58, 0.06), metalMat);
  headBoard.position.set(0, 0.88, -1.1);
  g.add(headBoard);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 2.12), sheetMat);
  mattress.position.y = 0.72;
  g.add(mattress);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.13, 0.36), pillowMat);
  pillow.position.set(0, 0.88, -0.78);
  g.add(pillow);

  return g;
}

export function createBookshelf(textures: TextureBundle): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({
    map: textures.woodDark,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.65, 0.55), woodMat);
  body.position.y = 1.325;
  g.add(body);

  const bookColors = [0x3d1e1e, 0x1e2c2a, 0x3b3222, 0x242636, 0x453528];
  for (let shelf = 0; shelf < 4; shelf++) {
    const y = 0.48 + shelf * 0.56;
    const row = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.34, 0.42),
      new THREE.MeshLambertMaterial({
        color: bookColors[(shelf * 3) % bookColors.length],
      })
    );
    row.position.set(0, y, 0.1);
    g.add(row);
  }
  return g;
}

export function createMorgueBank(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshLambertMaterial({
    color: 0x627076,
  });
  const handleMat = new THREE.MeshLambertMaterial({
    color: 0x9aa4a8,
  });

  const block = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 1.35), steelMat);
  block.position.y = 1.2;
  g.add(block);

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.04), handleMat);
      door.position.set(-0.82 + c * 0.82, 0.48 + r * 0.74, 0.69);
      g.add(door);
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.08), steelMat);
      pull.position.set(-0.82 + c * 0.82, 0.48 + r * 0.74, 0.74);
      g.add(pull);
    }
  }
  return g;
}

export interface EmergencySwitchRig {
  group: THREE.Group;
  lever: THREE.Mesh;
  lamp: THREE.Mesh;
  glowSprite: THREE.Sprite;
}

export function createEmergencySwitch(): EmergencySwitchRig {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.15, 0.38),
    new THREE.MeshLambertMaterial({ color: 0x3b2a24 })
  );
  box.position.y = 1.25;
  g.add(box);

  const lever = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.48, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xd9382b })
  );
  lever.position.set(0, 1.22, 0.28);
  lever.rotation.x = -0.45;
  g.add(lever);

  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xcc2c24 })
  );
  lamp.position.set(0, 1.98, 0.15);
  g.add(lamp);

  const glowSprite = createGlowSprite(0xd9352b, 2.8, 0.58);
  glowSprite.position.set(0, 1.98, 0.32);
  g.add(glowSprite);

  return { group: g, lever, lamp, glowSprite };
}

export function createPickupMesh(
  kind: 'fuse' | 'brass_key' | 'code_clue' | 'candle' | 'morgue_drawer_key' | 'exit_key' | 'battery' | 'note',
  textures: TextureBundle
): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'fuse') {
    const capMat = new THREE.MeshLambertMaterial({ color: 0xb89652, });
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xe88a38 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 8), glassMat);
    core.rotation.z = Math.PI / 2;
    const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 8), capMat);
    capL.rotation.z = Math.PI / 2;
    capL.position.x = -0.18;
    const capR = capL.clone();
    capR.position.x = 0.18;
    g.add(core, capL, capR);
  } else if (kind === 'brass_key' || kind === 'morgue_drawer_key' || kind === 'exit_key') {
    const isExit = kind === 'exit_key';
    const isDrawer = kind === 'morgue_drawer_key';
    const mat = new THREE.MeshLambertMaterial({
      color: isExit ? 0xd96055 : isDrawer ? 0x76b8c4 : 0xd4a954,
      emissive: isExit ? 0x992622 : isDrawer ? 0x265966 : 0x6b4e16,
      emissiveIntensity: 0.9,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12), mat);
    ring.position.x = -0.14;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 6), mat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.08;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.02), mat);
    tooth.position.set(0.2, -0.05, 0);
    g.add(ring, shaft, tooth);
  } else if (kind === 'candle') {
    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.38, 8),
      new THREE.MeshLambertMaterial({ color: 0xe2d2b5, })
    );
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.15, 5),
      new THREE.MeshBasicMaterial({ color: 0xffbc5a })
    );
    flame.position.y = 0.26;
    g.add(wax, flame);
  } else if (kind === 'battery') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.26, 8),
      new THREE.MeshLambertMaterial({
        color: 0x3b7a5e,
        emissive: 0x2a7a56,
        emissiveIntensity: 0.8,
      })
    );
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.04, 6),
      new THREE.MeshBasicMaterial({ color: 0xd8e0dc })
    );
    tip.position.y = 0.15;
    g.add(body, tip);
  } else {
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.025, 0.4),
      new THREE.MeshLambertMaterial({
        map: textures.paperNote,
        emissive: kind === 'code_clue' ? 0x6b5328 : 0x3d3629,
        emissiveIntensity: 0.7,
      })
    );
    g.add(paper);
  }

  // Zero-light-cost additive glow sprite for crisp readability in fog
  const lightColor =
    kind === 'fuse'
      ? 0xe88635
      : kind === 'exit_key'
        ? 0xd6483e
        : kind === 'battery'
          ? 0x4ca87b
          : kind === 'candle'
            ? 0xffb250
            : 0xd4b679;
  const glow = createGlowSprite(lightColor, 1.55, 0.62);
  glow.position.y = 0.16;
  g.add(glow);

  return g;
}
