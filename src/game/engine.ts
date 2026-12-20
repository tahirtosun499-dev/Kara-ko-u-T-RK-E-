import * as THREE from 'three';
import { HorrorAudioEngine } from './audio';
import {
  getTileChar,
  getWingAt,
  gridToWorldX,
  gridToWorldZ,
  isWall,
  LOCKED_BARRIER_TILES,
  LOCKER_DEFS,
  MAP_HEIGHT,
  MAP_WIDTH,
  PICKUP_PLACEMENTS,
  STALKER_PATROL_WAYPOINTS,
  STATIONS,
  TILE_SIZE,
  WALL_HEIGHT,
  worldToGridX,
  worldToGridZ,
} from './map';
import {
  type ChapelAltarRig,
  createArchiveSafe,
  createBookshelf,
  createChapelAltar,
  createEmergencySwitch,
  createGeneratorStation,
  createGlowSprite,
  createHospitalBed,
  createLockerMesh,
  createMorgueBank,
  createPickupMesh,
  createStalkerModel,
  disposeSharedGlowTexture,
  type EmergencySwitchRig,
  type GeneratorStationRig,
  type StalkerRig,
} from './props';
import {
  ACT_TITLES,
  clearCheckpoint,
  loadSavedStats,
  LORE_NOTES,
  recordDeath,
  recordVictory,
  SAFE_CODE,
  saveCheckpoint,
  TOTAL_CANDLES,
  TOTAL_FUSES,
  WING_NAMES,
} from './story';
import { createProceduralTextures, type TextureBundle } from './textures';
import type {
  ActNumber,
  DoorId,
  GamePhase,
  GameSnapshot,
  GraphicsQuality,
  ItemKind,
  LoreNoteData,
  SaveCheckpoint,
} from './types';

const QUALITY_KEY = 'kara_kogus_quality_v1';

function detectDefaultQuality(isSoftwareGl: boolean): GraphicsQuality {
  try {
    const stored = window.localStorage.getItem(QUALITY_KEY);
    if (stored === 'low' || stored === 'medium' || stored === 'high') return stored;
  } catch {
    // ignore storage access issues
  }
  if (isSoftwareGl) return 'low';
  if ((navigator.hardwareConcurrency || 4) <= 4) return 'low';
  try {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (probe) {
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      if (/Intel|HD Graphics|UHD|GT\s?7|GT\s?6|GT\s?10|Radeon HD|Mali|Adreno/i.test(gpu)) {
        return 'low';
      }
    }
  } catch {
    // ignore
  }
  return 'medium';
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookTarget = new THREE.Vector3();

const PLAYER_RADIUS = 0.56;
const STAND_HEIGHT = 1.68;
const CROUCH_HEIGHT = 1.05;
const WALK_SPEED = 4.35;
const SPRINT_SPEED = 6.95;
const CROUCH_SPEED = 2.45;
const INTERACT_RANGE = 3.1;

interface RuntimePickup {
  id: string;
  kind: ItemKind;
  label: string;
  x: number;
  z: number;
  baseY: number;
  collected: boolean;
  noteId?: string;
  clueDigit?: string;
  mesh: THREE.Group;
}

interface RuntimeBarrier {
  gx: number;
  gz: number;
  doorId: DoorId;
  mesh: THREE.Mesh;
  lamp: THREE.Mesh;
  glow: THREE.Sprite;
}

interface RuntimeLocker {
  id: string;
  x: number;
  z: number;
  facingYaw: number;
  exitX: number;
  exitZ: number;
}

interface FlickerLamp {
  x: number;
  y: number;
  z: number;
  color: number;
  bulb: THREE.Mesh;
  glow: THREE.Sprite;
  baseIntensity: number;
  phase: number;
  actMin: ActNumber;
}

type SnapshotListener = (snapshot: GameSnapshot) => void;

export class KaraKogusEngine {
  private container: HTMLElement;
  private onSnapshot: SnapshotListener;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: TextureBundle;
  private audio = new HorrorAudioEngine();
  private isSoftwareGl = false;

  private frameId = 0;
  private lastTime = 0;
  private elapsedTotal = 0;
  private disposed = false;
  private snapshotTimer = 0;

  // Player state
  private phase: GamePhase = 'title';
  private px = gridToWorldX(16.5);
  private pz = gridToWorldZ(13);
  private py = STAND_HEIGHT;
  private yaw = 0; // 0 looks toward -Z
  private pitch = 0;
  private bobPhase = 0;
  private lastStepSign = 1;
  private stamina = 100;
  private battery = 100;
  private flashlightOn = true;
  private isCrouching = false;
  private isHiding = false;
  private activeLocker: RuntimeLocker | null = null;
  private pointerLocked = false;
  private dragLooking = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input keys
  private keys = new Set<string>();

  // Progression (5 Acts)
  private act: ActNumber = 1;
  private runElapsed = 0;
  private fusesCollected = 0;
  private fusesPlaced = 0;
  private hasBrassKey = false;
  private cluesFound = new Set<string>();
  private safeUnlocked = false;
  private candlesCollected = 0;
  private candlesPlaced = 0;
  private chapelCleansed = false;
  private hasMorgueDrawerKey = false;
  private hasExitKey = false;
  private exitSwitchPulled = false;
  private notesRead = new Set<string>();
  private activeNote: LoreNoteData | null = null;
  private scaresSurvived = 0;
  private jumpscareCount = 0;
  private unexpectedScareTimer = 0;
  private unexpectedScareCooldown = 34;
  private unexpectedScareId = 0;
  private lockerHideElapsed = 0;
  private lockerBangDone = false;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private doorUnlocked: Record<DoorId, boolean> = {
    exit_gate: false,
    generator_wing: true,
    archive_wing: false,
    office_door: false,
    chapel_wing: false,
    morgue_wing: false,
  };

  // Flashlight rig
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private ambientCloseLight!: THREE.PointLight;
  private hemiLight!: THREE.HemisphereLight;

  // World entities
  private pickups: RuntimePickup[] = [];
  private barriers: RuntimeBarrier[] = [];
  private lockers: RuntimeLocker[] = [];
  private flickerLamps: FlickerLamp[] = [];
  private pooledLights: THREE.PointLight[] = [];
  private generatorRig!: GeneratorStationRig;
  private switchRig!: EmergencySwitchRig;
  private altarRig!: ChapelAltarRig;
  private exitGateGlow!: THREE.Sprite;
  private exitGateBulb!: THREE.Mesh;

  // Stalker AI ("Gölge")
  private stalkerRig!: StalkerRig;
  private sx = gridToWorldX(5);
  private sz = gridToWorldZ(7);
  private sYaw = 0;
  private sState: 'dormant' | 'patrol' | 'investigate' | 'chase' = 'patrol';
  private stalkerWakeTimer = 8;
  private sPath: Array<{ gx: number; gz: number }> = [];
  private sRepathTimer = 0;
  private sPatrolIndex = 0;
  private sLoseSightTimer = 0;
  private sAnimPhase = 0;
  private sLastChased = false;
  private dangerLevel = 0;
  private jumpscareTimer = 0;
  private screenShake = 0;

  // Psychological horror ("Baldiback style"): dead-silence traps, staring hallway apparition & VHS glitches
  private apparitionRig!: StalkerRig;
  private apparitionActive = false;
  private apparitionX = 0;
  private apparitionZ = 0;
  private apparitionLife = 0;
  private apparitionLookTime = 0;
  private apparitionCooldown = 22;
  private silenceDropTimer = 0;
  private silenceCooldown = 26;
  private vhsGlitchTimer = 0;
  private lastCalmYaw = 0;
  private turnTrackTimer = 0;
  private lastApparitionWasTurnScare = false;

  // Audio & Graphics settings
  private graphicsQuality: GraphicsQuality = 'low';
  private muted = false;
  private musicVolume = 0.65;
  private sfxVolume = 0.78;
  private bestTimeSeconds: number | null = null;
  private deathCount = 0;
  private hasCheckpoint = false;

  // Current interaction target cache
  private interactAction: (() => void) | null = null;
  private interactPrompt: string | null = null;

  constructor(container: HTMLElement, onSnapshot: SnapshotListener) {
    this.container = container;
    this.onSnapshot = onSnapshot;

    const saved = loadSavedStats();
    this.bestTimeSeconds = saved.bestTimeSeconds;
    this.deathCount = saved.deathCount;
    this.hasCheckpoint = saved.checkpoint !== null;

    this.initRenderer();
    this.buildWorld();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitSnapshot();
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private initRenderer(): void {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.graphicsQuality = detectDefaultQuality(this.isSoftwareGl);

    // antialias: false yields major FPS boost on older 4-core PCs / Intel HD integrated GPUs
    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;
    this.renderer = renderer;
    this.applyQualitySettings(false);

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    this.container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070a0d);
    scene.fog = new THREE.FogExp2(0x070a0d, 0.056);
    this.scene = scene;

    // Classic horror fast lighting: tight far plane matching fog fade-off
    const camera = new THREE.PerspectiveCamera(68, width / height, 0.08, 36);
    camera.position.set(this.px, this.py, this.pz);
    this.camera = camera;

    this.textures = createProceduralTextures(renderer);

    // Hemisphere base fill tuned for crisp MeshLambertMaterial shading (no PMREM IBL overhead!)
    this.hemiLight = new THREE.HemisphereLight(0x70899c, 0x24201c, 0.65);
    scene.add(this.hemiLight);

    // Player flashlight (SpotLight without shadows) + soft close fill
    this.flashlight = new THREE.SpotLight(0xf6e6cc, 2.8, 28, Math.PI / 5.0, 0.65, 1.0);
    this.flashlight.castShadow = false;
    this.flashlightTarget = new THREE.Object3D();
    scene.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    this.ambientCloseLight = new THREE.PointLight(0x90a8b3, 1.25, 8.5, 1.2);
    scene.add(this.ambientCloseLight);

    // Fixed 3-light dynamic room pool (active count scales with graphicsQuality: 1 / 2 / 3)
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xaec7b8, 0, 18, 1.2);
      scene.add(pl);
      this.pooledLights.push(pl);
    }
  }

  private buildWorld(): void {
    // Shared lightweight Lambert materials (~5x faster than PBR MeshStandardMaterial on older GPUs)
    const wallInstMat = new THREE.MeshLambertMaterial({ map: this.textures.wallInstitutional });
    const wallMorgueMat = new THREE.MeshLambertMaterial({ map: this.textures.wallMorgue });
    const wallChapelMat = new THREE.MeshLambertMaterial({ map: this.textures.wallChapel });
    const floorConcMat = new THREE.MeshLambertMaterial({ map: this.textures.floorConcrete });
    const floorMorgueMat = new THREE.MeshLambertMaterial({ map: this.textures.floorMorgue });
    const floorWoodMat = new THREE.MeshLambertMaterial({ map: this.textures.floorWood });
    const ceilingMat = new THREE.MeshLambertMaterial({ map: this.textures.ceilingPlaster });
    const doorMat = new THREE.MeshLambertMaterial({ map: this.textures.doorSteel });

    const wallGeo = new THREE.BoxGeometry(TILE_SIZE, WALL_HEIGHT, TILE_SIZE);
    const tileGeo = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
    const barrierGeo = new THREE.BoxGeometry(TILE_SIZE * 0.98, WALL_HEIGHT * 0.96, 0.24);

    // Collect instanced matrices for walls & floors by material type
    const instWalls: THREE.Matrix4[] = [];
    const morgueWalls: THREE.Matrix4[] = [];
    const chapelWalls: THREE.Matrix4[] = [];
    const concFloors: THREE.Matrix4[] = [];
    const morgueFloors: THREE.Matrix4[] = [];
    const woodFloors: THREE.Matrix4[] = [];
    const ceilings: THREE.Matrix4[] = [];

    const m = new THREE.Matrix4();
    const rotFloor = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    const rotCeil = new THREE.Matrix4().makeRotationX(Math.PI / 2);

    for (let gz = 0; gz < MAP_HEIGHT; gz++) {
      for (let gx = 0; gx < MAP_WIDTH; gx++) {
        const ch = getTileChar(gx, gz);
        const wx = gridToWorldX(gx);
        const wz = gridToWorldZ(gz);

        if (ch === '#') {
          m.makeTranslation(wx, WALL_HEIGHT / 2, wz);
          const nearMorgue = gz >= 19 && gx <= 12;
          const nearChapel = gz <= 6 && gx >= 18 && gx <= 25;
          if (nearMorgue) morgueWalls.push(m.clone());
          else if (nearChapel) chapelWalls.push(m.clone());
          else instWalls.push(m.clone());
        } else {
          // Floor tile
          m.makeTranslation(wx, 0, wz).multiply(rotFloor);
          if (ch === 'M' || ch === 'S') morgueFloors.push(m.clone());
          else if (ch === 'A' || ch === 'O') woodFloors.push(m.clone());
          else concFloors.push(m.clone());

          // Ceiling tile
          m.makeTranslation(wx, WALL_HEIGHT, wz).multiply(rotCeil);
          ceilings.push(m.clone());
        }
      }
    }

    const addInstanced = (geo: THREE.BufferGeometry, mat: THREE.Material, matrices: THREE.Matrix4[]) => {
      if (matrices.length === 0) return;
      const im = new THREE.InstancedMesh(geo, mat, matrices.length);
      for (let i = 0; i < matrices.length; i++) im.setMatrixAt(i, matrices[i]);
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    };

    addInstanced(wallGeo, wallInstMat, instWalls);
    addInstanced(wallGeo, wallMorgueMat, morgueWalls);
    addInstanced(wallGeo, wallChapelMat, chapelWalls);
    addInstanced(tileGeo, floorConcMat, concFloors);
    addInstanced(tileGeo, floorMorgueMat, morgueFloors);
    addInstanced(tileGeo, floorWoodMat, woodFloors);
    addInstanced(tileGeo, ceilingMat, ceilings);

    // Locked wing steel barriers with glowing status bulbs above doors
    for (const def of LOCKED_BARRIER_TILES) {
      const wx = gridToWorldX(def.gx);
      const wz = gridToWorldZ(def.gz);
      const mesh = new THREE.Mesh(barrierGeo, doorMat);
      mesh.position.set(wx, WALL_HEIGHT * 0.48, wz);
      this.scene.add(mesh);

      const lampMat = new THREE.MeshBasicMaterial({ color: 0xcc2c24 });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.16), lampMat);
      lamp.position.set(wx, WALL_HEIGHT - 0.35, wz + 0.38);
      this.scene.add(lamp);

      const glow = createGlowSprite(0xcc3328, 2.8, 0.58);
      glow.position.set(wx, WALL_HEIGHT - 0.42, wz + 0.52);
      this.scene.add(glow);

      this.barriers.push({ gx: def.gx, gz: def.gz, doorId: def.doorId, mesh, lamp, glow });
    }

    // Main Exit Gate double steel doors at Reception Hall south wall
    const exitX = gridToWorldX(16.5);
    const exitZ = gridToWorldZ(15.85);
    const gateLeft = new THREE.Mesh(new THREE.BoxGeometry(2.6, WALL_HEIGHT * 0.85, 0.25), doorMat);
    gateLeft.position.set(exitX - 1.32, WALL_HEIGHT * 0.425, exitZ);
    const gateRight = gateLeft.clone();
    gateRight.position.x = exitX + 1.32;
    this.scene.add(gateLeft, gateRight);

    this.exitGateBulb = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.24, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xd92f26 })
    );
    this.exitGateBulb.position.set(exitX, WALL_HEIGHT - 0.48, exitZ - 0.22);
    this.scene.add(this.exitGateBulb);

    this.exitGateGlow = createGlowSprite(0xd9352c, 4.4, 0.62);
    this.exitGateGlow.position.set(exitX, WALL_HEIGHT - 0.55, exitZ - 0.48);
    this.scene.add(this.exitGateGlow);

    // Build Steel Hide Lockers
    for (const def of LOCKER_DEFS) {
      const wx = gridToWorldX(def.gx);
      const wz = gridToWorldZ(def.gz);
      const mesh = createLockerMesh(this.textures);
      mesh.position.set(wx, 0, wz);
      mesh.rotation.y = def.facingYaw;
      this.scene.add(mesh);

      const exitXOff = Math.sin(def.facingYaw) * 1.45;
      const exitZOff = Math.cos(def.facingYaw) * 1.45;
      this.lockers.push({
        id: def.id,
        x: wx,
        z: wz,
        facingYaw: def.facingYaw,
        exitX: wx + exitXOff,
        exitZ: wz + exitZOff,
      });
    }

    // Objective stations
    this.generatorRig = createGeneratorStation();
    this.generatorRig.group.position.set(gridToWorldX(STATIONS.generator.gx), 0, gridToWorldZ(STATIONS.generator.gz));
    this.generatorRig.group.rotation.y = -Math.PI / 2;
    this.scene.add(this.generatorRig.group);

    this.switchRig = createEmergencySwitch();
    this.switchRig.group.position.set(gridToWorldX(STATIONS.exitSwitch.gx), 0, gridToWorldZ(STATIONS.exitSwitch.gz));
    this.switchRig.group.rotation.y = Math.PI;
    this.scene.add(this.switchRig.group);

    const safe = createArchiveSafe();
    safe.position.set(gridToWorldX(STATIONS.archiveSafe.gx), 0, gridToWorldZ(STATIONS.archiveSafe.gz));
    safe.rotation.y = Math.PI / 2;
    this.scene.add(safe);

    this.altarRig = createChapelAltar(this.textures);
    this.altarRig.group.position.set(gridToWorldX(STATIONS.chapelAltar.gx), 0, gridToWorldZ(STATIONS.chapelAltar.gz));
    this.scene.add(this.altarRig.group);

    // Atmospheric decorative furniture in each wing
    const bedSpots: Array<[number, number, number]> = [
      [1.8, 12, Math.PI / 2],
      [1.8, 14.5, Math.PI / 2],
      [6.4, 12, -Math.PI / 2],
      [30.2, 12, -Math.PI / 2],
      [30.2, 14, -Math.PI / 2],
      [27.5, 2.2, 0], // Surgery operating table
    ];
    for (const [bx, bz, rot] of bedSpots) {
      const bed = createHospitalBed();
      bed.position.set(gridToWorldX(bx), 0, gridToWorldZ(bz));
      bed.rotation.y = rot;
      this.scene.add(bed);
    }

    // Library bookshelves
    const shelfSpots: Array<[number, number, number]> = [
      [3.2, 1.3, 0],
      [5.5, 1.3, 0],
      [7, 3.2, -Math.PI / 2],
      [10, 1.3, 0],
      [12.5, 1.3, 0],
    ];
    for (const [sx, sz, rot] of shelfSpots) {
      const shelf = createBookshelf(this.textures);
      shelf.position.set(gridToWorldX(sx), 0, gridToWorldZ(sz));
      shelf.rotation.y = rot;
      this.scene.add(shelf);
    }

    // Morgue stainless steel drawer banks
    const morgueSpots: Array<[number, number, number]> = [
      [1.5, 22, Math.PI / 2],
      [4.5, 25.3, Math.PI],
      [7.5, 25.3, Math.PI],
    ];
    for (const [mx, mz, rot] of morgueSpots) {
      const bank = createMorgueBank();
      bank.position.set(gridToWorldX(mx), 0, gridToWorldZ(mz));
      bank.rotation.y = rot;
      this.scene.add(bank);
    }

    // Reception desk in Hall
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.05, 0.9),
      new THREE.MeshLambertMaterial({ map: this.textures.woodDark })
    );
    desk.position.set(gridToWorldX(16.5), 0.525, gridToWorldZ(12.2));
    this.scene.add(desk);

    // Overhead flickering fluorescent fixtures across corridors & rooms
    const lampDefs: Array<{ gx: number; gz: number; color: number; intensity: number; actMin: ActNumber }> = [
      { gx: 16.5, gz: 13.5, color: 0xaec7b8, intensity: 4.5, actMin: 1 },
      { gx: 16.5, gz: 8, color: 0x8ea6a2, intensity: 3.4, actMin: 1 },
      { gx: 23, gz: 23, color: 0xc2b08d, intensity: 3.0, actMin: 1 },
      { gx: 29, gz: 22.5, color: 0xe68d4c, intensity: 3.6, actMin: 1 },
      { gx: 9, gz: 7.5, color: 0x9ab3aa, intensity: 3.5, actMin: 2 },
      { gx: 24, gz: 7.5, color: 0x9ab3aa, intensity: 3.5, actMin: 2 },
      { gx: 4.5, gz: 3.5, color: 0xd9b372, intensity: 4.0, actMin: 2 },
      { gx: 11.5, gz: 3.5, color: 0xd9b372, intensity: 3.8, actMin: 2 },
      { gx: 4.5, gz: 18.5, color: 0x8aa1a8, intensity: 3.0, actMin: 2 },
      { gx: 28.5, gz: 18.5, color: 0x8aa1a8, intensity: 3.0, actMin: 2 },
      { gx: 29, gz: 3, color: 0x9ebec7, intensity: 4.4, actMin: 3 },
      { gx: 6, gz: 23, color: 0x7ab4c4, intensity: 4.2, actMin: 4 },
      { gx: 2, gz: 24, color: 0xcc4036, intensity: 3.5, actMin: 4 },
    ];

    const housingMat = new THREE.MeshLambertMaterial({ color: 0x1e2224 });
    for (let i = 0; i < lampDefs.length; i++) {
      const ld = lampDefs[i];
      const lx = gridToWorldX(ld.gx);
      const lz = gridToWorldZ(ld.gz);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.28), housingMat);
      housing.position.set(lx, WALL_HEIGHT - 0.08, lz);
      this.scene.add(housing);

      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(1.36, 0.05, 0.16),
        new THREE.MeshBasicMaterial({ color: ld.color })
      );
      bulb.position.set(lx, WALL_HEIGHT - 0.14, lz);
      this.scene.add(bulb);

      const glow = createGlowSprite(ld.color, 4.6, 0.42);
      glow.position.set(lx, WALL_HEIGHT - 0.35, lz);
      this.scene.add(glow);

      this.flickerLamps.push({
        x: lx,
        y: WALL_HEIGHT - 0.48,
        z: lz,
        color: ld.color,
        bulb,
        glow,
        baseIntensity: ld.intensity * 1.45,
        phase: i * 1.73,
        actMin: ld.actMin,
      });
    }

    // Build all interactive pickups
    for (const p of PICKUP_PLACEMENTS) {
      const mesh = createPickupMesh(p.kind, this.textures);
      const wx = gridToWorldX(p.gx);
      const wz = gridToWorldZ(p.gz);
      const baseY = p.kind === 'note' || p.kind === 'code_clue' ? 0.92 : 0.78;
      mesh.position.set(wx, baseY, wz);
      this.scene.add(mesh);

      this.pickups.push({
        id: p.id,
        kind: p.kind,
        label: p.label,
        x: wx,
        z: wz,
        baseY,
        collected: false,
        noteId: p.noteId,
        clueDigit: p.clueDigit,
        mesh,
      });
    }

    // Build the Stalker ("Gölge")
    this.stalkerRig = createStalkerModel(this.textures);
    this.stalkerRig.group.position.set(this.sx, 0, this.sz);
    this.scene.add(this.stalkerRig.group);

    // Lightweight staring corridor apparition ("Gözetleyen") — zero extra lights, hidden until spawned
    this.apparitionRig = createStalkerModel(this.textures);
    this.apparitionRig.group.visible = false;
    this.apparitionRig.eyeGlow.scale.set(0.75, 0.75, 1);
    this.scene.add(this.apparitionRig.group);
  }

  // ---------- Event Binding ----------
  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.cancelFrame();
  };

  private onContextRestored = (): void => {
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitSnapshot();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.start();
    if (this.phase === 'playing' && !this.pointerLocked) {
      this.dragLooking = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Fallback drag look remains active
      }
    }
  };

  private onPointerUp = (): void => {
    this.dragLooking = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (this.pointerLocked) {
      const sens = 0.0022;
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -0.78, 0.78);
    } else if (this.dragLooking) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * 0.0045;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.004, -0.78, 0.78);
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    if (code === 'KeyV') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'note' || this.phase === 'keypad' || this.phase === 'map') {
      if (code === 'Escape' || code === 'KeyE' || code === 'Tab' || code === 'KeyM') {
        this.closeOverlay();
      }
      return;
    }

    if (code === 'Escape') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'KeyF') {
      if (this.battery > 0) {
        this.flashlightOn = !this.flashlightOn;
        this.audio.playFlashlightClick();
        this.emitSnapshot();
      }
    } else if (code === 'KeyC' || code === 'ControlLeft') {
      this.isCrouching = !this.isCrouching;
    } else if (code === 'Tab' || code === 'KeyM') {
      this.setPhase('map');
    } else if (code === 'KeyE') {
      this.triggerInteract();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  // ---------- Public UI Controls ----------
  public startNewGame(): void {
    this.audio.start();
    clearCheckpoint();
    this.resetWorldState(null);
    this.phase = 'playing';
    this.showToast('Dört yedek sigortayı bul ve Jeneratör Dairesine tak. Dikkatli ol — Gölge koridorda!');
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore
    }
    this.emitSnapshot();
  }

  public continueFromCheckpoint(): void {
    this.audio.start();
    const saved = loadSavedStats();
    if (!saved.checkpoint) {
      this.startNewGame();
      return;
    }
    this.resetWorldState(saved.checkpoint);
    this.phase = 'playing';
    this.showToast(`Kayıttan devam edildi · ${ACT_TITLES[this.act]}`);
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore
    }
    this.emitSnapshot();
  }

  public resumeGame(): void {
    this.audio.start();
    this.phase = 'playing';
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore
    }
    this.emitSnapshot();
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    }
  }

  public closeOverlay(): void {
    this.activeNote = null;
    if (this.phase === 'note' || this.phase === 'keypad' || this.phase === 'map') {
      this.phase = 'playing';
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // ignore
      }
      this.emitSnapshot();
    }
  }

  public submitKeypadCode(code: string): boolean {
    if (code === SAFE_CODE.join('')) {
      this.safeUnlocked = true;
      this.doorUnlocked.chapel_wing = true;
      this.act = Math.max(this.act, 3) as ActNumber;
      this.audio.playPickup('major');
      this.updateBarriersVisual();
      this.saveCurrentCheckpoint();
      this.phase = 'playing';
      this.showToast('Kasa açıldı. Karanlık Şapel kapısının kilidi çözüldü.');
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // ignore
      }
      this.emitSnapshot();
      return true;
    }
    this.audio.playDoorCreak(true);
    return false;
  }

  public returnToTitle(): void {
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.phase = 'title';
    this.isHiding = false;
    this.activeLocker = null;
    this.emitSnapshot();
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    try {
      window.localStorage.setItem(QUALITY_KEY, quality);
    } catch {
      // ignore
    }
    this.applyQualitySettings(true);
    this.emitSnapshot();
  }

  private applyQualitySettings(updateCamera: boolean): void {
    const dpr = window.devicePixelRatio || 1;
    const scale =
      this.graphicsQuality === 'low'
        ? 0.72
        : this.graphicsQuality === 'medium'
          ? Math.min(dpr, 0.95)
          : Math.min(dpr, 1.2);
    this.renderer.setPixelRatio(this.isSoftwareGl ? Math.min(scale, 0.85) : scale);
    this.renderer.toneMapping =
      this.graphicsQuality === 'low' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    if (updateCamera) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.renderer.setSize(w, h);
      this.camera.far = this.graphicsQuality === 'low' ? 30 : this.graphicsQuality === 'medium' ? 36 : 42;
      this.camera.updateProjectionMatrix();
    }
  }

  public toggleMute(): void {
    this.muted = !this.muted;
    this.audio.setVolumes(this.musicVolume, this.sfxVolume, this.muted);
    this.emitSnapshot();
  }

  public setMusicVolume(v: number): void {
    this.musicVolume = v;
    this.audio.setVolumes(this.musicVolume, this.sfxVolume, this.muted);
    this.emitSnapshot();
  }

  public setSfxVolume(v: number): void {
    this.sfxVolume = v;
    this.audio.setVolumes(this.musicVolume, this.sfxVolume, this.muted);
    this.emitSnapshot();
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing') return;
    if (this.isHiding) {
      this.exitLocker();
      return;
    }
    if (this.interactAction) {
      this.interactAction();
      this.emitSnapshot();
    }
  }

  public setVirtualInput(key: string, pressed: boolean): void {
    if (pressed) this.keys.add(key);
    else this.keys.delete(key);
  }

  public toggleFlashlight(): void {
    if (this.phase !== 'playing' || this.battery <= 0) return;
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick();
    this.emitSnapshot();
  }

  public toggleMap(): void {
    if (this.phase === 'playing') this.setPhase('map');
    else if (this.phase === 'map') this.closeOverlay();
  }

  private setPhase(p: GamePhase): void {
    this.phase = p;
    if (p !== 'playing' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitSnapshot();
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 4.6;
  }

  private resetWorldState(cp: SaveCheckpoint | null): void {
    this.keys.clear();
    this.isHiding = false;
    this.activeLocker = null;
    this.isCrouching = false;
    this.activeNote = null;
    this.scaresSurvived = 0;
    this.jumpscareCount = 0;
    this.unexpectedScareTimer = 0;
    this.unexpectedScareCooldown = 28 + Math.random() * 18;
    this.lockerHideElapsed = 0;
    this.lockerBangDone = false;
    this.apparitionActive = false;
    if (this.apparitionRig) this.apparitionRig.group.visible = false;
    this.apparitionLife = 0;
    this.apparitionLookTime = 0;
    this.apparitionCooldown = 20 + Math.random() * 14;
    this.silenceDropTimer = 0;
    this.silenceCooldown = 24 + Math.random() * 16;
    this.vhsGlitchTimer = 0;
    this.lastCalmYaw = 0;
    this.turnTrackTimer = 0;
    this.lastApparitionWasTurnScare = false;
    this.audio.setSilenceDrop(false);
    this.dangerLevel = 0;
    this.screenShake = 0;
    this.sLastChased = false;
    this.jumpscareTimer = 0;
    this.stamina = 100;
    this.flashlightOn = true;

    if (cp) {
      this.act = cp.act;
      this.runElapsed = cp.elapsedSeconds;
      this.fusesCollected = cp.fusesCollected;
      this.fusesPlaced = cp.fusesPlaced;
      this.hasBrassKey = cp.hasBrassKey;
      this.cluesFound = new Set(cp.cluesFound);
      this.safeUnlocked = cp.safeUnlocked;
      this.candlesCollected = cp.candlesCollected;
      this.candlesPlaced = cp.candlesPlaced;
      this.chapelCleansed = cp.chapelCleansed;
      this.hasMorgueDrawerKey = Boolean(cp.hasMorgueDrawerKey);
      this.hasExitKey = cp.hasExitKey;
      this.exitSwitchPulled = Boolean(cp.exitSwitchPulled);
      this.notesRead = new Set(cp.notesRead);
      this.battery = Math.max(45, cp.battery);
      this.px = gridToWorldX(cp.playerGridX);
      this.pz = gridToWorldZ(cp.playerGridZ);
    } else {
      this.act = 1;
      this.runElapsed = 0;
      this.fusesCollected = 0;
      this.fusesPlaced = 0;
      this.hasBrassKey = false;
      this.cluesFound = new Set();
      this.safeUnlocked = false;
      this.candlesCollected = 0;
      this.candlesPlaced = 0;
      this.chapelCleansed = false;
      this.hasMorgueDrawerKey = false;
      this.hasExitKey = false;
      this.exitSwitchPulled = false;
      this.notesRead = new Set();
      this.battery = 100;
      this.px = gridToWorldX(16.5);
      this.pz = gridToWorldZ(13.2);
    }

    this.yaw = 0;
    this.pitch = 0;
    this.py = STAND_HEIGHT;

    this.doorUnlocked = {
      exit_gate: this.hasExitKey && this.exitSwitchPulled,
      generator_wing: true,
      archive_wing: this.fusesPlaced >= TOTAL_FUSES,
      office_door: this.hasBrassKey,
      chapel_wing: this.safeUnlocked,
      morgue_wing: this.chapelCleansed,
    };

    // Sync pickup visibility
    let fCount = 0;
    let cCount = 0;
    for (const p of this.pickups) {
      let col = false;
      if (p.kind === 'fuse') {
        fCount++;
        col = fCount <= this.fusesCollected;
      } else if (p.kind === 'brass_key') {
        col = this.hasBrassKey;
      } else if (p.kind === 'code_clue' && p.noteId) {
        col = this.cluesFound.has(p.noteId);
      } else if (p.kind === 'candle') {
        cCount++;
        col = cCount <= this.candlesCollected;
      } else if (p.kind === 'morgue_drawer_key') {
        col = this.hasMorgueDrawerKey;
      } else if (p.kind === 'exit_key') {
        col = this.hasExitKey;
      } else if (p.kind === 'note' && p.noteId) {
        col = this.notesRead.has(p.noteId);
      }
      p.collected = col;
      p.mesh.visible = !col;
    }

    // Update station visuals
    this.updateGeneratorVisual();
    this.updateSwitchVisual();
    this.updateAltarVisual();
    this.updateBarriersVisual();

    // Stalker starts patrolling far wing right from Act 1 (8s fair grace on new run)
    this.sx = gridToWorldX(5);
    this.sz = gridToWorldZ(7);
    if (this.act >= 2) {
      this.sState = 'patrol';
      this.stalkerWakeTimer = 0;
    } else {
      this.sState = 'dormant';
      this.stalkerWakeTimer = 8;
    }
    this.sPath = [];
    this.sRepathTimer = 0.2;
    this.stalkerRig.group.position.set(this.sx, 0, this.sz);
  }

  private saveCurrentCheckpoint(): void {
    const cp: SaveCheckpoint = {
      act: this.act,
      elapsedSeconds: this.runElapsed,
      fusesCollected: this.fusesCollected,
      fusesPlaced: this.fusesPlaced,
      hasBrassKey: this.hasBrassKey,
      cluesFound: Array.from(this.cluesFound),
      safeUnlocked: this.safeUnlocked,
      candlesCollected: this.candlesCollected,
      candlesPlaced: this.candlesPlaced,
      chapelCleansed: this.chapelCleansed,
      hasMorgueDrawerKey: this.hasMorgueDrawerKey,
      hasExitKey: this.hasExitKey,
      exitSwitchPulled: this.exitSwitchPulled,
      notesRead: Array.from(this.notesRead),
      battery: this.battery,
      playerGridX: worldToGridX(this.px),
      playerGridZ: worldToGridZ(this.pz),
      savedAt: Date.now(),
    };
    saveCheckpoint(cp);
    this.hasCheckpoint = true;
  }

  private updateGeneratorVisual(): void {
    for (let i = 0; i < this.generatorRig.bulbs.length; i++) {
      const mat = this.generatorRig.bulbs[i].material as THREE.MeshBasicMaterial;
      mat.color.setHex(i < this.fusesPlaced ? 0x4ade80 : 0xcc3322);
    }
    this.generatorRig.glowSprite.material.color.setHex(this.fusesPlaced >= TOTAL_FUSES ? 0x67d48f : 0xe05832);
  }

  private updateSwitchVisual(): void {
    if (!this.switchRig) return;
    this.switchRig.lever.rotation.x = this.exitSwitchPulled ? 0.55 : -0.45;
    const col = this.exitSwitchPulled ? 0x42e088 : this.hasExitKey ? 0xffa63d : 0xcc2c24;
    (this.switchRig.lamp.material as THREE.MeshBasicMaterial).color.setHex(col);
    this.switchRig.glowSprite.material.color.setHex(col);
  }

  private updateAltarVisual(): void {
    for (let i = 0; i < this.altarRig.candles.length; i++) {
      this.altarRig.candles[i].visible = i < this.candlesPlaced;
    }
    this.altarRig.glowSprite.material.opacity = 0.24 + this.candlesPlaced * 0.14;
  }

  private updateBarriersVisual(): void {
    for (const b of this.barriers) {
      const unlocked = this.doorUnlocked[b.doorId];
      b.mesh.visible = !unlocked;
      const mat = b.lamp.material as THREE.MeshBasicMaterial;
      const col = unlocked ? 0x4ed98a : 0xcc3328;
      mat.color.setHex(col);
      b.glow.material.color.setHex(col);
    }

    const exitMat = this.exitGateBulb.material as THREE.MeshBasicMaterial;
    const exitCol = this.hasExitKey && this.exitSwitchPulled ? 0x42e088 : this.hasExitKey ? 0xffa63d : 0xd9352c;
    exitMat.color.setHex(exitCol);
    this.exitGateGlow.material.color.setHex(exitCol);
  }

  private isTileBlockedForEntity(gx: number, gz: number, isStalker: boolean): boolean {
    if (isWall(gx, gz)) return true;
    for (const b of this.barriers) {
      if (b.gx === gx && b.gz === gz && !this.doorUnlocked[b.doorId]) {
        // Stalker roams outer corridors smoothly; blocked by sealed wing doors too
        return true;
      }
    }
    if (!isStalker) return false;
    return false;
  }

  private resolveCollision(nx: number, nz: number, currentX: number, currentZ: number): [number, number] {
    let x = currentX;
    let z = currentZ;
    if (!this.collidesAt(nx, currentZ)) x = nx;
    if (!this.collidesAt(x, nz)) z = nz;
    return [x, z];
  }

  private collidesAt(wx: number, wz: number): boolean {
    const r = PLAYER_RADIUS;
    const checks: Array<[number, number]> = [
      [wx - r, wz - r],
      [wx + r, wz - r],
      [wx - r, wz + r],
      [wx + r, wz + r],
    ];
    for (const [cx, cz] of checks) {
      if (this.isTileBlockedForEntity(worldToGridX(cx), worldToGridZ(cz), false)) {
        return true;
      }
    }
    return false;
  }

  // BFS Grid Pathfinding for Stalker AI (zero clipping around corners)
  private findPath(startGx: number, startGz: number, goalGx: number, goalGz: number): Array<{ gx: number; gz: number }> {
    const sx = THREE.MathUtils.clamp(startGx, 1, MAP_WIDTH - 2);
    const sz = THREE.MathUtils.clamp(startGz, 1, MAP_HEIGHT - 2);
    const ex = THREE.MathUtils.clamp(goalGx, 1, MAP_WIDTH - 2);
    const ez = THREE.MathUtils.clamp(goalGz, 1, MAP_HEIGHT - 2);
    if (sx === ex && sz === ez) return [];

    const visited = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
    const parent = new Int16Array(MAP_WIDTH * MAP_HEIGHT).fill(-1);
    const queue: number[] = [];
    const sIdx = sz * MAP_WIDTH + sx;
    const eIdx = ez * MAP_WIDTH + ex;
    queue.push(sIdx);
    visited[sIdx] = 1;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let found = false;
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      if (cur === eIdx) {
        found = true;
        break;
      }
      const cx = cur % MAP_WIDTH;
      const cz = Math.floor(cur / MAP_WIDTH);
      for (const [dx, dz] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx <= 0 || nz <= 0 || nx >= MAP_WIDTH - 1 || nz >= MAP_HEIGHT - 1) continue;
        const nIdx = nz * MAP_WIDTH + nx;
        if (visited[nIdx]) continue;
        if (this.isTileBlockedForEntity(nx, nz, true)) continue;
        visited[nIdx] = 1;
        parent[nIdx] = cur;
        queue.push(nIdx);
      }
    }

    if (!found) return [];
    const path: Array<{ gx: number; gz: number }> = [];
    let cur = eIdx;
    while (cur !== sIdx && cur !== -1) {
      path.push({ gx: cur % MAP_WIDTH, gz: Math.floor(cur / MAP_WIDTH) });
      cur = parent[cur];
    }
    path.reverse();
    return path;
  }

  private hasLineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(dist / 0.85);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const gx = worldToGridX(ax + (bx - ax) * t);
      const gz = worldToGridZ(az + (bz - az) * t);
      if (this.isTileBlockedForEntity(gx, gz, true)) return false;
    }
    return true;
  }

  private enterLocker(lk: RuntimeLocker): void {
    this.isHiding = true;
    this.activeLocker = lk;
    this.lockerHideElapsed = 0;
    this.lockerBangDone = false;
    this.px = lk.x;
    this.pz = lk.z;
    this.yaw = lk.facingYaw + Math.PI; // Look outward through front slits
    // Fix facing orientation: camera looks along (-sin(yaw), 0, -cos(yaw))
    this.yaw = Math.atan2(-Math.sin(lk.facingYaw), -Math.cos(lk.facingYaw));
    this.pitch = 0;
    this.flashlightOn = false;
    this.audio.playLockerToggle();
    this.showToast('Saklandın · Nefesini tut. Çıkmak için [E]');
  }

  private triggerUnexpectedScare(playScreech = true): void {
    if (this.phase !== 'playing') return;
    this.unexpectedScareTimer = 0.44;
    this.unexpectedScareId++;
    this.jumpscareCount++;
    this.screenShake = Math.max(this.screenShake, 0.82);
    if (playScreech) {
      this.audio.playUnexpectedScare();
    }
    this.snapshotTimer = 0;
    this.emitSnapshot();
  }

  private exitLocker(): void {
    if (!this.activeLocker) return;
    this.px = this.activeLocker.exitX;
    this.pz = this.activeLocker.exitZ;
    this.isHiding = false;
    this.activeLocker = null;
    this.audio.playLockerToggle();
  }

  // ---------- Main Loop ----------
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private cancelFrame(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedTotal += dt;

    if (this.phase === 'title') {
      // Slow eerie cinematic camera drift down Reception Hall
      this.camera.position.set(
        gridToWorldX(16.5) + Math.sin(this.elapsedTotal * 0.22) * 1.4,
        1.78 + Math.sin(this.elapsedTotal * 0.48) * 0.06,
        gridToWorldZ(13.8) + Math.cos(this.elapsedTotal * 0.16) * 0.8
      );
      _lookTarget.set(
        gridToWorldX(16.5) + Math.sin(this.elapsedTotal * 0.15) * 2.2,
        1.55,
        gridToWorldZ(7.5)
      );
      this.camera.lookAt(_lookTarget);
      this.flashlight.position.copy(this.camera.position);
      this.flashlightTarget.position.copy(_lookTarget);
      this.flashlight.intensity = 2.6 + Math.sin(this.elapsedTotal * 23) * (Math.random() > 0.94 ? 1.1 : 0.12);
      this.ambientCloseLight.position.copy(this.camera.position);
      this.updateEnvironmentFX(dt);
      this.audio.update(dt, this.elapsedTotal, true);
    } else if (this.phase === 'playing') {
      this.runElapsed += dt;
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.toastMessage = null;
      }

      if (this.unexpectedScareTimer > 0) {
        this.unexpectedScareTimer -= dt;
        if (this.unexpectedScareTimer <= 0) {
          this.unexpectedScareTimer = 0;
          this.snapshotTimer = 0;
          this.emitSnapshot();
        }
      } else {
        this.unexpectedScareCooldown -= dt;
        if (this.unexpectedScareCooldown <= 0 && !this.isHiding && this.runElapsed > 20) {
          this.triggerUnexpectedScare(true);
          this.unexpectedScareCooldown = Math.max(24, 56 - this.act * 5) + Math.random() * 26;
        }
      }

      if (this.isHiding) {
        this.lockerHideElapsed += dt;
        if (!this.lockerBangDone && this.lockerHideElapsed > 7.5) {
          this.lockerBangDone = true;
          this.audio.playLockerBang();
          this.vhsGlitchTimer = 0.55;
          this.triggerUnexpectedScare(false);
          this.showToast('Dolabın kapağına sertçe vuruldu!');
        }
      }

      this.updatePsychologicalHorror(dt);
      this.updatePlayer(dt);
      this.updatePickupsAndInteract(dt);
      this.updateStalker(dt);
      this.updateEnvironmentFX(dt);
      this.audio.setSilenceDrop(this.silenceDropTimer > 0);
      this.audio.setState(this.act, this.dangerLevel, this.sState === 'chase', this.isHiding);
      this.audio.update(dt, this.elapsedTotal, false);
    } else if (this.phase === 'jumpscare') {
      this.jumpscareTimer -= dt;
      // Whip camera straight into the Stalker's porcelain mask!
      this.camera.position.lerp(
        _v1.set(this.sx + Math.sin(this.sYaw) * 1.05, 2.25, this.sz + Math.cos(this.sYaw) * 1.05),
        Math.min(1, dt * 16)
      );
      this.camera.position.x += (Math.random() - 0.5) * 0.12;
      this.camera.position.y += (Math.random() - 0.5) * 0.12;
      this.camera.lookAt(this.sx, 2.38, this.sz);
      this.flashlight.position.copy(this.camera.position);
      this.flashlightTarget.position.set(this.sx, 2.3, this.sz);
      this.flashlight.intensity = 5.2;
      this.flashlight.color.setHex(0xff5242);

      if (this.jumpscareTimer <= 0) {
        const stats = recordDeath();
        this.deathCount = stats.deathCount;
        this.flashlight.color.setHex(0xf6e6cc);
        this.setPhase('gameover');
      }
    } else if (this.phase === 'ending_cinematic') {
      // Pure silence & adrenaline riser managed by the meadow ending overlay; skip heavy WebGL render
      this.scheduleNextFrame();
      return;
    } else {
      // Paused, note, keypad, map, gameover, victory
      this.audio.update(dt, this.elapsedTotal, true);
    }

    this.renderer.render(this.scene, this.camera);

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.22) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }

    this.scheduleNextFrame();
  }

  private updatePlayer(dt: number): void {
    // Keyboard look fallback (Arrow Left/Right)
    const turnSpeed = 2.0;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;

    if (this.isHiding && this.activeLocker) {
      // Slight constrained peering inside steel locker
      const baseYaw = Math.atan2(-Math.sin(this.activeLocker.facingYaw), -Math.cos(this.activeLocker.facingYaw));
      let diff = this.yaw - baseYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      diff = THREE.MathUtils.clamp(diff, -0.52, 0.52);
      this.yaw = baseYaw + diff;
      this.stamina = Math.min(100, this.stamina + 18 * dt);
    } else {
      // Standard WASD movement
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.crossVectors(_forward, _up).normalize();

      let mx = 0;
      let mz = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
        mx += _forward.x;
        mz += _forward.z;
      }
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
        mx -= _forward.x;
        mz -= _forward.z;
      }
      if (this.keys.has('KeyD')) {
        mx += _right.x;
        mz += _right.z;
      }
      if (this.keys.has('KeyA')) {
        mx -= _right.x;
        mz -= _right.z;
      }

      const moving = mx * mx + mz * mz > 0.001;
      const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.isCrouching && moving;
      const sprinting = wantsSprint && this.stamina > 6;

      if (sprinting) {
        this.stamina = Math.max(0, this.stamina - 22 * dt);
      } else {
        this.stamina = Math.min(100, this.stamina + (moving ? 9 : 19) * dt);
      }

      if (moving) {
        const len = Math.hypot(mx, mz);
        mx /= len;
        mz /= len;
        const speed = sprinting ? SPRINT_SPEED : this.isCrouching ? CROUCH_SPEED : WALK_SPEED;
        const [rx, rz] = this.resolveCollision(this.px + mx * speed * dt, this.pz + mz * speed * dt, this.px, this.pz);
        this.px = rx;
        this.pz = rz;

        // Head-bob + synced surface-aware footsteps
        const bobRate = sprinting ? 12.2 : this.isCrouching ? 5.6 : 8.2;
        this.bobPhase += bobRate * dt;
        const stepSign = Math.sin(this.bobPhase) >= 0 ? 1 : -1;
        if (stepSign !== this.lastStepSign) {
          this.lastStepSign = stepSign;
          const wing = getWingAt(worldToGridX(this.px), worldToGridZ(this.pz));
          const surf = wing === 'morgue' || wing === 'surgery' ? 'morgue' : wing === 'archive' || wing === 'office' ? 'wood' : 'concrete';
          this.audio.playFootstep(surf, sprinting ? 1.0 : this.isCrouching ? 0.35 : 0.65);
        }
      }
    }

    // Smooth crouch height & camera positioning
    const targetY = this.isCrouching && !this.isHiding ? CROUCH_HEIGHT : STAND_HEIGHT;
    this.py = THREE.MathUtils.damp(this.py, targetY, 9.5, dt);

    const bobAmp = this.isHiding ? 0 : this.isCrouching ? 0.025 : 0.055;
    const shake = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 0.08 : 0;
    this.screenShake = Math.max(0, this.screenShake - dt * 1.8);

    this.camera.position.set(this.px + shake, this.py + Math.sin(this.bobPhase) * bobAmp, this.pz + shake);

    _forward.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    _lookTarget.copy(this.camera.position).add(_forward);
    this.camera.lookAt(_lookTarget);

    // Smooth damped flashlight lag (physical hand weight)
    this.flashlight.position.lerp(
      _v2.set(this.camera.position.x, this.camera.position.y - 0.14, this.camera.position.z),
      Math.min(1, dt * 16)
    );
    this.flashlightTarget.position.lerp(
      _v1.copy(this.camera.position).addScaledVector(_forward, 10),
      Math.min(1, dt * 14)
    );
    this.ambientCloseLight.position.copy(this.camera.position);

    // Battery drain & eerie low-battery flicker
    if (this.flashlightOn && !this.isHiding) {
      this.battery = Math.max(0, this.battery - 0.42 * dt); // ~4 min per full charge + 8 pickups!
      if (this.battery <= 0) {
        this.flashlightOn = false;
        this.audio.playFlashlightClick();
        this.showToast('El fenerinin pili bitti! Yedek pil bul.');
      }
    }

    if (this.flashlightOn && !this.isHiding) {
      const scareDip = this.unexpectedScareTimer > 0 ? 0.12 : 1.0;
      const lowFlicker = this.battery < 24 && Math.sin(this.elapsedTotal * 29) > 0.65 ? 0.18 : 1.0;
      const stalkerFlicker = this.dangerLevel > 0.62 && Math.sin(this.elapsedTotal * 43) > 0.5 ? 0.28 : 1.0;
      this.flashlight.intensity = 3.1 * lowFlicker * stalkerFlicker * scareDip;
    } else {
      this.flashlight.intensity = 0;
    }
  }

  private updatePickupsAndInteract(dt: number): void {
    // Animate floating/rotating pickup items
    for (const p of this.pickups) {
      if (p.collected) continue;
      p.mesh.position.y = p.baseY + Math.sin(this.elapsedTotal * 2.2 + p.x) * 0.08;
      p.mesh.rotation.y += dt * 0.7;
    }

    if (this.isHiding) {
      this.interactPrompt = '[E] Dolaptan Çık';
      this.interactAction = () => this.exitLocker();
      return;
    }

    let bestDist = INTERACT_RANGE;
    let prompt: string | null = null;
    let action: (() => void) | null = null;

    // 1. Check pickups
    for (const p of this.pickups) {
      if (p.collected) continue;
      const d = Math.hypot(p.x - this.px, p.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        if (p.kind === 'exit_key' && !this.hasMorgueDrawerKey) {
          prompt = 'Kilitli Çekmece · Morg Çekmece Anahtarı Gerekli';
          action = () => {
            this.audio.playDoorCreak(true);
            this.showToast('Önce Ameliyathanedeki Morg Çekmece Anahtarını bul.');
          };
        } else {
          prompt = `[E] ${p.label} Al`;
          action = () => this.collectPickup(p);
        }
      }
    }

    // 2. Check lockers
    for (const lk of this.lockers) {
      const d = Math.hypot(lk.x - this.px, lk.z - this.pz);
      if (d < bestDist && d < 2.65) {
        bestDist = d;
        prompt = '[E] Dolapta Saklan';
        action = () => this.enterLocker(lk);
      }
    }

    // 3. Check locked doors (brass key unlocks office door)
    for (const b of this.barriers) {
      if (this.doorUnlocked[b.doorId]) continue;
      const bx = gridToWorldX(b.gx);
      const bz = gridToWorldZ(b.gz);
      const d = Math.hypot(bx - this.px, bz - this.pz);
      if (d < bestDist + 0.4) {
        bestDist = d;
        if (b.doorId === 'office_door') {
          if (this.hasBrassKey) {
            prompt = '[E] Başhekim Odasını Aç';
            action = () => {
              this.doorUnlocked.office_door = true;
              this.audio.playDoorCreak(false);
              this.updateBarriersVisual();
              this.showToast('Başhekim Odası açıldı.');
            };
          } else {
            prompt = 'Kilitli · Pirinç Anahtar Gerekli';
            action = () => {
              this.audio.playDoorCreak(true);
              this.showToast('Önce kuzey koridorundaki Pirinç Anahtarı bul.');
            };
          }
        } else if (b.doorId === 'archive_wing') {
          prompt = 'Elektrik Kesik · Jeneratörü Çalıştır (Bölüm I)';
          action = () => this.audio.playDoorCreak(true);
        } else if (b.doorId === 'chapel_wing') {
          prompt = 'Mühürlü · Arşiv Kasasını Aç (Bölüm II)';
          action = () => this.audio.playDoorCreak(true);
        } else if (b.doorId === 'morgue_wing') {
          prompt = 'Mühürlü · Şapel Ritüelini Tamamla (Bölüm III)';
          action = () => this.audio.playDoorCreak(true);
        }
      }
    }

    // 4. Objective Stations
    const genDist = Math.hypot(gridToWorldX(STATIONS.generator.gx) - this.px, gridToWorldZ(STATIONS.generator.gz) - this.pz);
    if (genDist < bestDist + 0.5) {
      bestDist = genDist;
      if (this.fusesPlaced >= TOTAL_FUSES) {
        prompt = 'Jeneratör Çalışıyor';
        action = null;
      } else if (this.fusesCollected > this.fusesPlaced) {
        prompt = `[E] Sigortayı Tak (${this.fusesPlaced}/${TOTAL_FUSES})`;
        action = () => this.placeFuse();
      } else {
        prompt = `Jeneratör Panosu · ${this.fusesCollected}/${TOTAL_FUSES} Sigorta Toplandı`;
        action = () => this.audio.playDoorCreak(true);
      }
    }

    const switchDist = Math.hypot(gridToWorldX(STATIONS.exitSwitch.gx) - this.px, gridToWorldZ(STATIONS.exitSwitch.gz) - this.pz);
    if (switchDist < bestDist + 0.5) {
      bestDist = switchDist;
      if (this.exitSwitchPulled) {
        prompt = 'Acil Kilit Şalteri İndirildi';
        action = null;
      } else if (this.hasExitKey) {
        prompt = '[E] Acil Kilit Şalterini İndir';
        action = () => this.pullExitSwitch();
      } else {
        prompt = 'Acil Kilit Şalteri · Önce Çıkış Anahtarını Al';
        action = () => {
          this.audio.playDoorCreak(true);
          this.showToast('Şalter yalnızca Demir Çıkış Anahtarı alındıktan sonra devreye girer.');
        };
      }
    }

    const safeDist = Math.hypot(gridToWorldX(STATIONS.archiveSafe.gx) - this.px, gridToWorldZ(STATIONS.archiveSafe.gz) - this.pz);
    if (safeDist < bestDist + 0.5) {
      bestDist = safeDist;
      if (this.safeUnlocked) {
        prompt = 'Arşiv Kasası Açık';
        action = null;
      } else {
        prompt = '[E] Arşiv Kasası Şifresi';
        action = () => this.setPhase('keypad');
      }
    }

    const altarDist = Math.hypot(gridToWorldX(STATIONS.chapelAltar.gx) - this.px, gridToWorldZ(STATIONS.chapelAltar.gz) - this.pz);
    if (altarDist < bestDist + 0.5) {
      bestDist = altarDist;
      if (this.chapelCleansed) {
        prompt = 'Şapel Ritüeli Tamamlandı';
        action = null;
      } else if (this.candlesCollected > this.candlesPlaced) {
        prompt = `[E] Ritüel Mumunu Yak (${this.candlesPlaced}/${TOTAL_CANDLES})`;
        action = () => this.placeCandle();
      } else {
        prompt = `Şapel Sunağı · ${this.candlesCollected}/${TOTAL_CANDLES} Mum Toplandı`;
        action = () => this.audio.playDoorCreak(true);
      }
    }

    const exitDist = Math.hypot(gridToWorldX(STATIONS.exitGate.gx) - this.px, gridToWorldZ(STATIONS.exitGate.gz) - this.pz);
    if (exitDist < bestDist + 0.7) {
      bestDist = exitDist;
      if (this.hasExitKey && this.exitSwitchPulled) {
        prompt = '[E] Ana Çıkış Kapısını Aç ve Kaç!';
        action = () => this.triggerVictory();
      } else if (this.hasExitKey) {
        prompt = 'Manyetik Kilit Aktif · Jeneratör Dairesindeki Şalteri İndir';
        action = () => {
          this.audio.playDoorCreak(true);
          this.showToast('Önce Jeneratör Dairesine koşup Acil Kilit Şalterini indir!');
        };
      } else {
        const doneCount =
          (this.fusesPlaced >= TOTAL_FUSES ? 1 : 0) +
          (this.safeUnlocked ? 1 : 0) +
          (this.chapelCleansed ? 1 : 0) +
          (this.hasExitKey ? 1 : 0) +
          (this.exitSwitchPulled ? 1 : 0);
        prompt = `Ana Çıkış Kapısı · ${doneCount}/5 Mühür Açıldı`;
        action = () => {
          this.audio.playDoorCreak(true);
          this.showToast('Çıkış için Morg\'daki Demir Anahtarı bulmalısın.');
        };
      }
    }

    const promptChanged = this.interactPrompt !== prompt;
    this.interactPrompt = prompt;
    this.interactAction = action;
    if (promptChanged) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }
  }

  private collectPickup(p: RuntimePickup): void {
    p.collected = true;
    p.mesh.visible = false;

    if (p.kind === 'battery') {
      this.battery = Math.min(100, this.battery + 48);
      this.audio.playPickup('item');
      this.showToast('El feneri pili dolduruldu (+48%).');
    } else if (p.kind === 'fuse') {
      this.fusesCollected++;
      this.audio.playPickup('item');
      this.showToast(`Sigorta bulundu (${this.fusesCollected}/${TOTAL_FUSES}). Jeneratör Dairesine götür.`);
      if (p.id === 'fuse_4') {
        this.triggerUnexpectedScare(true);
      }
    } else if (p.kind === 'brass_key') {
      this.hasBrassKey = true;
      this.audio.playPickup('major');
      this.triggerUnexpectedScare(true);
      this.showToast('Pirinç Anahtar alındı. Başhekim Odasını açabilirsin.');
    } else if (p.kind === 'code_clue' && p.noteId) {
      this.cluesFound.add(p.noteId);
      this.notesRead.add(p.noteId);
      this.audio.playPickup('note');
      this.activeNote = LORE_NOTES[p.noteId] ?? null;
      if (this.activeNote) this.setPhase('note');
    } else if (p.kind === 'candle') {
      this.candlesCollected++;
      this.audio.playPickup('item');
      this.showToast(`Ritüel mumu bulundu (${this.candlesCollected}/${TOTAL_CANDLES}). Şapel sunağına götür.`);
      if (p.id === 'candle_3') {
        this.triggerUnexpectedScare(true);
      }
    } else if (p.kind === 'morgue_drawer_key') {
      this.hasMorgueDrawerKey = true;
      this.audio.playPickup('major');
      this.triggerUnexpectedScare(true);
      this.saveCurrentCheckpoint();
      this.showToast('Morg Çekmece Anahtarı alındı! Şimdi Soğuk Morg\'a in.');
    } else if (p.kind === 'exit_key') {
      this.hasExitKey = true;
      this.act = 5;
      this.updateBarriersVisual();
      this.updateSwitchVisual();
      this.audio.playPowerUp();
      this.sState = 'chase';
      this.sRepathTimer = 0;
      this.triggerUnexpectedScare(true);
      this.saveCurrentCheckpoint();
      this.showToast('Alarm çaldı! Önce Jeneratör Dairesindeki Acil Kilit Şalterini indir!');
    } else if (p.kind === 'note' && p.noteId) {
      this.notesRead.add(p.noteId);
      this.audio.playPickup('note');
      this.activeNote = LORE_NOTES[p.noteId] ?? null;
      if (this.activeNote) this.setPhase('note');
    }
  }

  private placeFuse(): void {
    this.fusesPlaced = this.fusesCollected;
    this.updateGeneratorVisual();
    if (this.fusesPlaced >= TOTAL_FUSES) {
      this.doorUnlocked.archive_wing = true;
      this.act = 2;
      this.updateBarriersVisual();
      this.audio.playPowerUp();
      this.sState = 'patrol';
      this.sPath = [];
      this.screenShake = 0.55;
      this.saveCurrentCheckpoint();
      this.showToast('Elektrik geldi! Arşiv açıldı — Gölge artık daha hızlı dolaşıyor.');
    } else {
      this.audio.playPickup('item');
      this.showToast(`Sigorta takıldı (${this.fusesPlaced}/${TOTAL_FUSES}).`);
    }
  }

  private placeCandle(): void {
    this.candlesPlaced = this.candlesCollected;
    this.updateAltarVisual();
    if (this.candlesPlaced >= TOTAL_CANDLES) {
      this.chapelCleansed = true;
      this.doorUnlocked.morgue_wing = true;
      this.act = 4;
      this.updateBarriersVisual();
      this.audio.playPowerUp();
      this.screenShake = 0.5;
      this.saveCurrentCheckpoint();
      this.showToast('Şapel mühürü kırıldı! Önce Ameliyathanedeki Çekmece Anahtarını al.');
    } else {
      this.audio.playPickup('item');
      this.showToast(`Mum yakıldı (${this.candlesPlaced}/${TOTAL_CANDLES}).`);
    }
  }

  private pullExitSwitch(): void {
    this.exitSwitchPulled = true;
    this.doorUnlocked.exit_gate = true;
    this.updateSwitchVisual();
    this.updateBarriersVisual();
    this.audio.playPowerUp();
    this.sState = 'chase';
    this.sRepathTimer = 0;
    this.screenShake = 0.7;
    this.saveCurrentCheckpoint();
    this.showToast('Çıkış kilidi açıldı! Giriş Holüne koş!');
  }

  private triggerVictory(): void {
    const stats = recordVictory(this.runElapsed);
    this.bestTimeSeconds = stats.bestTimeSeconds;
    this.hasCheckpoint = false;
    this.audio.setSilenceDrop(true);
    this.audio.playEndingAdrenalineRiser();
    this.setPhase('ending_cinematic');
  }

  public playEndingTwitch(intensity = 0.7): void {
    this.audio.playEndingMicroTwitch(intensity);
  }

  public playEndingHeadSnap(): void {
    this.audio.playEndingHeadSnap();
  }

  public completeEndingCinematic(): void {
    this.audio.setSilenceDrop(false);
    this.setPhase('victory');
  }

  private updateStalker(dt: number): void {
    if (this.sState === 'dormant') {
      this.stalkerRig.group.visible = false;
      this.stalkerWakeTimer -= dt;
      if (this.stalkerWakeTimer <= 0) {
        this.sState = 'patrol';
        this.audio.playDoorCreak(false);
        this.showToast('Karanlık koridorlarda ayak sesleri yankılandı... Gölge seni arıyor.');
      }
      this.dangerLevel = THREE.MathUtils.damp(this.dangerLevel, 0, 4.5, dt);
      return;
    }

    const dist = Math.hypot(this.px - this.sx, this.pz - this.sz);
    this.dangerLevel = THREE.MathUtils.damp(
      this.dangerLevel,
      THREE.MathUtils.clamp(1 - (dist - 3) / 22, 0, 1),
      4.5,
      dt
    );
    this.stalkerRig.group.visible = true;

    const sightRange = this.flashlightOn ? 18.5 : 11.0;
    const canSee = !this.isHiding && dist < sightRange && this.hasLineOfSight(this.sx, this.sz, this.px, this.pz);

    if (canSee) {
      if (this.sState !== 'chase') {
        this.audio.playSpottedStinger();
        this.screenShake = 0.55;
        this.sLastChased = true;
      }
      this.sState = 'chase';
      this.sLoseSightTimer = 5.5;
    } else if (this.sState === 'chase') {
      this.sLoseSightTimer -= dt;
      if (this.sLoseSightTimer <= 0 || this.isHiding && dist > 5.0) {
        if (this.sLastChased) {
          this.scaresSurvived++;
          this.sLastChased = false;
        }
        this.sState = 'patrol';
        this.sRepathTimer = 0;
      }
    }

    // Recompute BFS path periodically
    this.sRepathTimer -= dt;
    if (this.sRepathTimer <= 0) {
      this.sRepathTimer = this.sState === 'chase' ? 0.45 : 1.4;
      const sgx = worldToGridX(this.sx);
      const sgz = worldToGridZ(this.sz);
      let tgx: number;
      let tgz: number;

      if (this.sState === 'chase' && !this.isHiding) {
        tgx = worldToGridX(this.px);
        tgz = worldToGridZ(this.pz);
      } else {
        const wp = STALKER_PATROL_WAYPOINTS[this.sPatrolIndex % STALKER_PATROL_WAYPOINTS.length];
        tgx = wp.gx;
        tgz = wp.gz;
        if (Math.hypot(gridToWorldX(tgx) - this.sx, gridToWorldZ(tgz) - this.sz) < 2.5) {
          this.sPatrolIndex = (this.sPatrolIndex + 1 + Math.floor(Math.random() * 2)) % STALKER_PATROL_WAYPOINTS.length;
        }
      }
      this.sPath = this.findPath(sgx, sgz, tgx, tgz);
    }

    // Move along path (gradual threat ramp across all 5 Acts)
    const speedBase =
      this.act === 5
        ? 4.75
        : this.act === 4
          ? 4.15
          : this.act === 3
            ? 3.65
            : this.act === 2
              ? 3.15
              : 2.55;
    const speed = this.sState === 'chase' ? speedBase : speedBase * 0.68;

    let moveX = 0;
    let moveZ = 0;
    if (this.sPath.length > 0) {
      const nextNode = this.sPath[0];
      const tx = gridToWorldX(nextNode.gx);
      const tz = gridToWorldZ(nextNode.gz);
      const dx = tx - this.sx;
      const dz = tz - this.sz;
      const nd = Math.hypot(dx, dz);
      if (nd < 0.75) {
        this.sPath.shift();
      } else {
        moveX = dx / nd;
        moveZ = dz / nd;
      }
    } else if (this.sState === 'chase' && !this.isHiding && dist > 0.1) {
      moveX = (this.px - this.sx) / dist;
      moveZ = (this.pz - this.sz) / dist;
    }

    if (moveX !== 0 || moveZ !== 0) {
      this.sx += moveX * speed * dt;
      this.sz += moveZ * speed * dt;
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.sYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.sYaw += diff * Math.min(1, dt * 8);
    }

    // Animate eerie twitching stride
    this.sAnimPhase += dt * (this.sState === 'chase' ? 9.5 : 4.8);
    const swing = Math.sin(this.sAnimPhase) * (this.sState === 'chase' ? 0.68 : 0.34);
    this.stalkerRig.leftLeg.rotation.x = swing;
    this.stalkerRig.rightLeg.rotation.x = -swing;
    this.stalkerRig.leftArm.rotation.x = -swing * 0.85 - (this.sState === 'chase' ? 0.75 : 0.15);
    this.stalkerRig.rightArm.rotation.x = swing * 0.85 - (this.sState === 'chase' ? 0.75 : 0.15);
    this.stalkerRig.headGroup.rotation.z = Math.sin(this.elapsedTotal * 2.1) * 0.12 + (Math.random() > 0.985 ? 0.35 : 0);
    this.stalkerRig.group.position.set(this.sx, Math.abs(Math.sin(this.sAnimPhase)) * 0.08, this.sz);
    this.stalkerRig.group.rotation.y = this.sYaw;

    // Jumpscare capture check
    if (!this.isHiding && dist < 1.55) {
      this.jumpscareCount++;
      this.audio.playJumpscare();
      this.jumpscareTimer = 1.15;
      this.setPhase('jumpscare');
    }
  }

  private updateEnvironmentFX(_dt: number): void {
    const t = this.elapsedTotal;
    const redAlarm = this.hasExitKey && this.phase === 'playing';
    const refX = this.camera.position.x;
    const refZ = this.camera.position.z;

    // Pick up to 3 closest powered lamps for our dynamic light pool (zero array allocations)
    let bestIdx0 = -1, bestIdx1 = -1, bestIdx2 = -1;
    let bestD0 = Infinity, bestD1 = Infinity, bestD2 = Infinity;
    let bestInt0 = 0, bestInt1 = 0, bestInt2 = 0;
    let bestCol0 = 0, bestCol1 = 0, bestCol2 = 0;

    for (let i = 0; i < this.flickerLamps.length; i++) {
      const lamp = this.flickerLamps[i];
      const powered = this.act >= lamp.actMin || this.fusesPlaced >= TOTAL_FUSES;
      if (!powered) {
        lamp.bulb.visible = false;
        lamp.glow.visible = false;
        continue;
      }
      lamp.bulb.visible = true;
      lamp.glow.visible = true;

      const flickerWave = Math.sin(t * 7.5 + lamp.phase) * Math.sin(t * 19.3 + lamp.phase * 1.7);
      const dip = flickerWave > 0.84 ? 0.3 : 1.0;
      let col = lamp.color;
      let inten = lamp.baseIntensity * dip;
      if (redAlarm) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
        col = 0xd9352b;
        inten = lamp.baseIntensity * (0.45 + pulse * 0.85);
      }

      lamp.glow.material.color.setHex(col);
      lamp.glow.material.opacity = redAlarm ? 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 5.2)) : 0.42 * dip;
      (lamp.bulb.material as THREE.MeshBasicMaterial).color.setHex(col);

      const dx = lamp.x - refX;
      const dz = lamp.z - refZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD0) {
        bestD2 = bestD1; bestIdx2 = bestIdx1; bestInt2 = bestInt1; bestCol2 = bestCol1;
        bestD1 = bestD0; bestIdx1 = bestIdx0; bestInt1 = bestInt0; bestCol1 = bestCol0;
        bestD0 = d2; bestIdx0 = i; bestInt0 = inten; bestCol0 = col;
      } else if (d2 < bestD1) {
        bestD2 = bestD1; bestIdx2 = bestIdx1; bestInt2 = bestInt1; bestCol2 = bestCol1;
        bestD1 = d2; bestIdx1 = i; bestInt1 = inten; bestCol1 = col;
      } else if (d2 < bestD2) {
        bestD2 = d2; bestIdx2 = i; bestInt2 = inten; bestCol2 = col;
      }
    }

    const maxActiveLights = this.graphicsQuality === 'low' ? 1 : this.graphicsQuality === 'medium' ? 2 : 3;
    const idxs = [bestIdx0, bestIdx1, bestIdx2];
    const ints = [bestInt0, bestInt1, bestInt2];
    const cols = [bestCol0, bestCol1, bestCol2];
    for (let k = 0; k < this.pooledLights.length; k++) {
      const pl = this.pooledLights[k];
      const idx = idxs[k];
      if (k >= maxActiveLights || idx === -1) {
        pl.intensity = 0;
      } else {
        const lamp = this.flickerLamps[idx];
        pl.position.set(lamp.x, lamp.y, lamp.z);
        pl.color.setHex(cols[k]);
        pl.intensity = Math.min(2.2, ints[k] * 0.4);
      }
    }

    // Subtle candle halo pulse on Chapel altar
    this.altarRig.glowSprite.material.opacity =
      0.22 + this.candlesPlaced * 0.13 + Math.sin(t * 7.5) * 0.05;
  }

  private getObjectiveText(): string {
    if (this.act === 1) {
      return this.fusesCollected < TOTAL_FUSES
        ? `Sigortaları bul (${this.fusesCollected}/${TOTAL_FUSES}) · Çamaşırhane, Koğuşlar, Kuzey Koridoru`
        : 'Dört sigortayı Jeneratör Dairesindeki panoya tak';
    }
    if (this.act === 2) {
      if (!this.hasBrassKey) return 'Pirinç Anahtarı bul · Kuzey Koridoru';
      if (this.cluesFound.size < 4) {
        return `Şifre notlarını topla (${this.cluesFound.size}/4) · Arşiv, Başhekim, Batı Koğuşu, Güney`;
      }
      return 'Arşiv Kasasını dört haneli şifreyle aç';
    }
    if (this.act === 3) {
      return this.candlesCollected < TOTAL_CANDLES
        ? `Ritüel mumlarını bul (${this.candlesCollected}/${TOTAL_CANDLES}) · Hastane Kanatları`
        : 'Beş mumu Karanlık Şapel sunağına yerleştir';
    }
    if (this.act === 4) {
      if (!this.hasMorgueDrawerKey) {
        return 'Ameliyathanedeki Morg Çekmece Anahtarını bul';
      }
      return 'Soğuk Morg\'daki Demir Çıkış Anahtarını bul';
    }
    return this.exitSwitchPulled
      ? 'Giriş Holündeki Ana Çıkış Kapısına koş!'
      : 'Jeneratör Dairesindeki Acil Kilit Şalterini indir!';
  }

  private emitSnapshot(): void {
    const gx = worldToGridX(this.px);
    const gz = worldToGridZ(this.pz);
    const wing = getWingAt(gx, gz);
    const seals =
      (this.fusesPlaced >= TOTAL_FUSES ? 1 : 0) +
      (this.safeUnlocked ? 1 : 0) +
      (this.chapelCleansed ? 1 : 0) +
      (this.hasExitKey ? 1 : 0) +
      (this.exitSwitchPulled ? 1 : 0);

    const digits: [string, string, string, string] = [
      this.cluesFound.has('note_clue_1') ? SAFE_CODE[0] : '?',
      this.cluesFound.has('note_clue_2') ? SAFE_CODE[1] : '?',
      this.cluesFound.has('note_clue_3') ? SAFE_CODE[2] : '?',
      this.cluesFound.has('note_clue_4') ? SAFE_CODE[3] : '?',
    ];

    this.onSnapshot({
      phase: this.phase,
      act: this.act,
      actTitle: ACT_TITLES[this.act],
      objectiveText: this.getObjectiveText(),
      wingName: WING_NAMES[wing],
      elapsedSeconds: this.runElapsed,
      battery: Math.round(this.battery),
      flashlightOn: this.flashlightOn,
      stamina: Math.round(this.stamina),
      isCrouching: this.isCrouching,
      isHiding: this.isHiding,
      isPointerLocked: this.pointerLocked,
      dangerLevel: this.dangerLevel,
      isChased: this.sState === 'chase',
      unexpectedScareActive: this.unexpectedScareTimer > 0,
      unexpectedScareId: this.unexpectedScareId,
      silenceDropActive: this.silenceDropTimer > 0,
      vhsGlitchActive: this.vhsGlitchTimer > 0,
      interactPrompt: this.interactPrompt,
      toastMessage: this.toastMessage,
      fusesCollected: this.fusesCollected,
      fusesPlaced: this.fusesPlaced,
      hasBrassKey: this.hasBrassKey,
      cluesFound: Array.from(this.cluesFound),
      safeCodeDigits: digits,
      safeUnlocked: this.safeUnlocked,
      candlesCollected: this.candlesCollected,
      candlesPlaced: this.candlesPlaced,
      chapelCleansed: this.chapelCleansed,
      hasMorgueDrawerKey: this.hasMorgueDrawerKey,
      hasExitKey: this.hasExitKey,
      exitSwitchPulled: this.exitSwitchPulled,
      notesRead: Array.from(this.notesRead),
      scaresSurvived: this.scaresSurvived,
      jumpscareCount: this.jumpscareCount,
      sealsCompleted: seals,
      activeNote: this.activeNote,
      playerNormX: THREE.MathUtils.clamp((this.px / TILE_SIZE + MAP_WIDTH / 2) / MAP_WIDTH, 0, 1),
      playerNormZ: THREE.MathUtils.clamp((this.pz / TILE_SIZE + MAP_HEIGHT / 2) / MAP_HEIGHT, 0, 1),
      playerYaw: this.yaw,
      graphicsQuality: this.graphicsQuality,
      muted: this.muted,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      hasCheckpoint: this.hasCheckpoint,
      bestTimeSeconds: this.bestTimeSeconds,
      deathCount: this.deathCount,
    });
  }

  // Psychological dread: dead-silence drops, staring corridor apparition & turn-around paranoia
  private updatePsychologicalHorror(dt: number): void {
    if (this.vhsGlitchTimer > 0) {
      this.vhsGlitchTimer -= dt;
      if (this.vhsGlitchTimer <= 0) {
        this.vhsGlitchTimer = 0;
        this.snapshotTimer = 0;
        this.emitSnapshot();
      }
    }

    // 1. Dead-silence trap ("Sessizlik Tuzağı")
    if (this.silenceDropTimer > 0) {
      this.silenceDropTimer -= dt;
      if (this.silenceDropTimer <= 0) {
        this.silenceDropTimer = 0;
        if (!this.isHiding && this.sState !== 'chase') {
          if (Math.random() < 0.55) {
            this.audio.playDistantDoorSlam();
            this.screenShake = Math.max(this.screenShake, 0.38);
            this.showToast('Uzak koridorda bir demir kapı sertçe kapandı...');
          } else {
            this.audio.playWhisperStatic();
            this.vhsGlitchTimer = 0.42;
            this.spawnApparition(false);
          }
        }
        this.silenceCooldown = 28 + Math.random() * 24;
        this.snapshotTimer = 0;
        this.emitSnapshot();
      }
    } else if (this.sState !== 'chase' && !this.isHiding && this.runElapsed > 16) {
      this.silenceCooldown -= dt;
      if (this.silenceCooldown <= 0) {
        this.silenceDropTimer = 8 + Math.random() * 5.5;
        this.snapshotTimer = 0;
        this.emitSnapshot();
      }
    }

    // 2. Turn-around paranoia detection (sudden >128 deg camera spin after walking forward)
    this.turnTrackTimer += dt;
    if (this.turnTrackTimer >= 1.1) {
      let yawDelta = this.yaw - this.lastCalmYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      if (
        Math.abs(yawDelta) > 2.25 &&
        !this.isHiding &&
        !this.apparitionActive &&
        this.sState !== 'chase' &&
        this.apparitionCooldown < 12 &&
        Math.random() < 0.48
      ) {
        this.spawnApparition(true);
      }
      this.lastCalmYaw = this.yaw;
      this.turnTrackTimer = 0;
    }

    // 3. Corridor apparition spawn timer
    if (!this.apparitionActive) {
      if (!this.isHiding && this.sState !== 'chase' && this.runElapsed > 14) {
        this.apparitionCooldown -= dt;
        if (this.apparitionCooldown <= 0) {
          this.spawnApparition(false);
        }
      }
      return;
    }

    // Update active staring apparition
    this.apparitionLife -= dt;
    this.apparitionRig.headGroup.rotation.z = Math.sin(this.elapsedTotal * 3.1) * 0.14;
    this.apparitionRig.group.rotation.y = Math.atan2(this.px - this.apparitionX, this.pz - this.apparitionZ);

    const dx = this.apparitionX - this.px;
    const dz = this.apparitionZ - this.pz;
    const dist = Math.hypot(dx, dz);
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const dot = dist > 0.01 ? (dx * fx + dz * fz) / dist : 1;

    if (dot > 0.88 && this.flashlightOn) {
      this.apparitionLookTime += dt;
    }

    if (dist < 5.2 || this.apparitionLookTime > 0.36 || this.apparitionLife <= 0) {
      const triggerScare = this.lastApparitionWasTurnScare || (dist < 5.2 && Math.random() < 0.65);
      this.apparitionActive = false;
      this.apparitionRig.group.visible = false;
      this.apparitionCooldown = Math.max(22, 42 - this.act * 3) + Math.random() * 20;
      this.vhsGlitchTimer = 0.48;
      this.snapshotTimer = 0;
      this.emitSnapshot();

      if (triggerScare) {
        this.triggerUnexpectedScare(true);
      } else {
        this.audio.playWhisperStatic();
        this.screenShake = Math.max(this.screenShake, 0.36);
      }
    }
  }

  private spawnApparition(inFrontNow: boolean): void {
    const dirX = -Math.sin(this.yaw);
    const dirZ = -Math.cos(this.yaw);
    const distances = inFrontNow ? [6.8, 5.8, 8.2] : [11.5, 9.5, 13.5, 8.0];
    for (const d of distances) {
      const tx = this.px + dirX * d;
      const tz = this.pz + dirZ * d;
      const gx = worldToGridX(tx);
      const gz = worldToGridZ(tz);
      if (!this.isTileBlockedForEntity(gx, gz, true) && this.hasLineOfSight(this.px, this.pz, tx, tz)) {
        this.apparitionX = tx;
        this.apparitionZ = tz;
        this.apparitionRig.group.position.set(tx, 0, tz);
        this.apparitionRig.group.rotation.y = Math.atan2(this.px - tx, this.pz - tz);
        this.apparitionRig.group.visible = true;
        this.apparitionActive = true;
        this.apparitionLife = inFrontNow ? 1.6 : 5.2;
        this.apparitionLookTime = 0;
        this.lastApparitionWasTurnScare = inFrontNow;
        this.vhsGlitchTimer = 0.25;
        this.audio.playWhisperStatic();
        this.snapshotTimer = 0;
        this.emitSnapshot();
        return;
      }
    }
    this.apparitionCooldown = 12;
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelFrame();
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.audio.dispose();
    this.textures.dispose();
    disposeSharedGlowTexture();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
