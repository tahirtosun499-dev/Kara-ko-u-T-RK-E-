import type { ActNumber, DoorId, ItemKind, WingId } from './types';

export const TILE_SIZE = 3.4;
export const WALL_HEIGHT = 3.85;

// 33 columns x 27 rows — guaranteed looping corridors across 9 wings
export const MAP_ROWS: string[] = [
  '#################################', // 0
  '#AAAAAAA#OOOOOO#..#CCCCCC#SSSSSS#', // 1
  '#AAAAAAA#OOOOOO#..#CCCCCC#SSSSSS#', // 2
  '#AAAAAAA#OOOOOO#..#CCCCCC#SSSSSS#', // 3
  '#AAAAAAA#OOOOOO#..#CCCCCC#SSSSSS#', // 4
  '#AAAAAAA#OOOOOO#..#CCCCCC#SSSSSS#', // 5
  '####.######.####..####.######.###', // 6  Doors: (4,6) Archive, (11,6) Office, (22,6) Chapel, (29,6) Surgery
  '#...............................#', // 7  North corridor loop
  '#...............................#', // 8
  '#WWWWWWW#...#........#...#WWWWWW#', // 9
  '#WWWWWWW#...#........#...#WWWWWW#', // 10
  '#WWWWWWW....#..HHHH..#....WWWWWW#', // 11 W open sides at (8,11) & (25,11)
  '#WWWWWWW#...#..HHHH..#...#WWWWWW#', // 12
  '#WWWWWWW#......HHHH......#WWWWWW#', // 13 Open passages into Reception Hall
  '#WWWWWWW#......HHHH......#WWWWWW#', // 14
  '#WWWWWWW#...#..HHHH..#...#WWWWWW#', // 15
  '#WWWWWWW#...#.######.#...#WWWWWW#', // 16
  '####.######.#..####..#.######.###', // 17 South corridor connections: (4,17) & (29,17)
  '#...............................#', // 18 South loop corridor
  '#...............................#', // 19
  '####.######.####..####.######.###', // 20 Doors: (4,20) Morgue, (11,20) Morgue, (22,20) Laundry, (29,20) Generator
  '#MMMMMMMMMMM#...##...#LLLL#GGGGG#', // 21
  '#MMMMMMMMMMM#...##...#LLLL#GGGGG#', // 22
  '#MMMMMMMMMMM..........LLLL#GGGGG#', // 23 Open southern loop through Laundry <-> Generator
  '#MMMMMMMMMMM#........#LLLL#GGGGG#', // 24
  '#MMMMMMMMMMM#...##...#LLLL.GGGGG#', // 25 Side door L<->G at (26,25)
  '#################################', // 26
];

export const MAP_HEIGHT = MAP_ROWS.length;
export const MAP_WIDTH = MAP_ROWS[0].length;

for (let r = 0; r < MAP_HEIGHT; r++) {
  if (MAP_ROWS[r].length !== MAP_WIDTH) {
    throw new Error(`Map row ${r} has length ${MAP_ROWS[r].length}, expected ${MAP_WIDTH}`);
  }
}

export function gridToWorldX(gx: number): number {
  return (gx - MAP_WIDTH / 2 + 0.5) * TILE_SIZE;
}

export function gridToWorldZ(gz: number): number {
  return (gz - MAP_HEIGHT / 2 + 0.5) * TILE_SIZE;
}

export function worldToGridX(wx: number): number {
  return Math.floor(wx / TILE_SIZE + MAP_WIDTH / 2);
}

export function worldToGridZ(wz: number): number {
  return Math.floor(wz / TILE_SIZE + MAP_HEIGHT / 2);
}

export function getTileChar(gx: number, gz: number): string {
  if (gx < 0 || gz < 0 || gx >= MAP_WIDTH || gz >= MAP_HEIGHT) return '#';
  return MAP_ROWS[gz][gx];
}

export function isWall(gx: number, gz: number): boolean {
  return getTileChar(gx, gz) === '#';
}

export function getWingAt(gx: number, gz: number): WingId {
  const ch = getTileChar(gx, gz);
  switch (ch) {
    case 'A':
      return 'archive';
    case 'O':
      return 'office';
    case 'C':
      return 'chapel';
    case 'S':
      return 'surgery';
    case 'W':
      return 'ward';
    case 'M':
      return 'morgue';
    case 'L':
      return 'laundry';
    case 'G':
      return 'generator';
    default:
      return 'hall';
  }
}

export const LOCKED_BARRIER_TILES: Array<{ gx: number; gz: number; doorId: DoorId }> = [
  { gx: 4, gz: 6, doorId: 'archive_wing' },
  { gx: 11, gz: 6, doorId: 'office_door' },
  { gx: 22, gz: 6, doorId: 'chapel_wing' },
  { gx: 4, gz: 20, doorId: 'morgue_wing' },
  { gx: 11, gz: 20, doorId: 'morgue_wing' },
];

export interface LockerDef {
  id: string;
  gx: number;
  gz: number;
  facingYaw: number;
}

export const LOCKER_DEFS: LockerDef[] = [
  { id: 'lk_hall', gx: 12, gz: 10, facingYaw: Math.PI / 2 },
  { id: 'lk_gen_corridor', gx: 20, gz: 18, facingYaw: Math.PI },
  { id: 'lk_laundry', gx: 22, gz: 24, facingYaw: 0 },
  { id: 'lk_gen', gx: 30, gz: 21, facingYaw: Math.PI },
  { id: 'lk_ward_w', gx: 2, gz: 10, facingYaw: Math.PI / 2 },
  { id: 'lk_ward_e', gx: 30, gz: 10, facingYaw: -Math.PI / 2 },
  { id: 'lk_archive', gx: 2, gz: 1, facingYaw: 0 },
  { id: 'lk_office', gx: 14, gz: 2, facingYaw: -Math.PI / 2 },
  { id: 'lk_chapel', gx: 19, gz: 2, facingYaw: Math.PI / 2 },
  { id: 'lk_surgery', gx: 30, gz: 1, facingYaw: 0 },
  { id: 'lk_morgue', gx: 2, gz: 24, facingYaw: Math.PI / 2 },
  { id: 'lk_morgue_2', gx: 10, gz: 22, facingYaw: -Math.PI / 2 },
];

export interface PickupPlacement {
  id: string;
  kind: ItemKind;
  gx: number;
  gz: number;
  label: string;
  noteId?: string;
  clueDigit?: string;
  actHint?: ActNumber;
}

export const PICKUP_PLACEMENTS: PickupPlacement[] = [
  // Act 1 — 4 Fuses across opposite corners of the hospital!
  { id: 'fuse_1', kind: 'fuse', gx: 23, gz: 22, label: 'Sigorta (Çamaşırhane)', actHint: 1 },
  { id: 'fuse_2', kind: 'fuse', gx: 30, gz: 15, label: 'Sigorta (Doğu Koğuşu)', actHint: 1 },
  { id: 'fuse_3', kind: 'fuse', gx: 3, gz: 15, label: 'Sigorta (Batı Koğuşu)', actHint: 1 },
  { id: 'fuse_4', kind: 'fuse', gx: 16, gz: 3, label: 'Sigorta (Kuzey Koridoru)', actHint: 1 },
  { id: 'note_reception', kind: 'note', gx: 15, gz: 13, label: 'Nöbetçi Hemşire Kaydı', noteId: 'note_reception' },
  { id: 'note_generator', kind: 'note', gx: 28, gz: 23, label: 'Teknisyen Notu', noteId: 'note_generator' },

  // Act 2 — Brass Key + 4 Code Clues (Code: 4 1 9 7)
  { id: 'brass_key', kind: 'brass_key', gx: 28, gz: 8, label: 'Pirinç Anahtar', actHint: 2 },
  { id: 'clue_1', kind: 'code_clue', gx: 5, gz: 2, label: 'Arşiv Dosyası (I)', noteId: 'note_clue_1', clueDigit: '4', actHint: 2 },
  { id: 'clue_2', kind: 'code_clue', gx: 11, gz: 2, label: 'Başhekim Mektubu (II)', noteId: 'note_clue_2', clueDigit: '1', actHint: 2 },
  { id: 'clue_3', kind: 'code_clue', gx: 2, gz: 13, label: 'Hasta 19 Günlüğü (III)', noteId: 'note_clue_3', clueDigit: '9', actHint: 2 },
  { id: 'clue_4', kind: 'code_clue', gx: 14, gz: 19, label: 'Bekçi Telsiz Kaydı (IV)', noteId: 'note_clue_4', clueDigit: '7', actHint: 2 },

  // Act 3 — 5 Ritual Candles scattered across 5 separate rooms!
  { id: 'candle_1', kind: 'candle', gx: 6, gz: 10, label: 'Ritüel Mumu (Batı Koğuşu)', actHint: 3 },
  { id: 'candle_2', kind: 'candle', gx: 29, gz: 3, label: 'Ritüel Mumu (Ameliyathane)', actHint: 3 },
  { id: 'candle_3', kind: 'candle', gx: 26, gz: 12, label: 'Ritüel Mumu (Doğu Koğuşu)', actHint: 3 },
  { id: 'candle_4', kind: 'candle', gx: 13, gz: 4, label: 'Ritüel Mumu (Başhekim)', actHint: 3 },
  { id: 'candle_5', kind: 'candle', gx: 24, gz: 25, label: 'Ritüel Mumu (Çamaşırhane)', actHint: 3 },

  // Act 4 — Surgery Lore + Morgue Drawer Key + Morgue Report + Exit Key
  { id: 'note_surgery', kind: 'note', gx: 27, gz: 4, label: 'Cerrahın Son Kaydı', noteId: 'note_surgery', actHint: 4 },
  { id: 'morgue_drawer_key', kind: 'morgue_drawer_key', gx: 30, gz: 2, label: 'Morg Çekmece Anahtarı', actHint: 4 },
  { id: 'note_morgue', kind: 'note', gx: 8, gz: 22, label: 'Adli Tabip Raporu', noteId: 'note_morgue', actHint: 4 },
  { id: 'exit_key', kind: 'exit_key', gx: 3, gz: 25, label: 'Demir Çıkış Anahtarı', actHint: 4 },

  // 10 Flashlight Batteries for long 15+ minute survival play
  { id: 'bat_1', kind: 'battery', gx: 18, gz: 14, label: 'El Feneri Pili' },
  { id: 'bat_2', kind: 'battery', gx: 29, gz: 24, label: 'El Feneri Pili' },
  { id: 'bat_3', kind: 'battery', gx: 9, gz: 7, label: 'El Feneri Pili' },
  { id: 'bat_4', kind: 'battery', gx: 6, gz: 4, label: 'El Feneri Pili' },
  { id: 'bat_5', kind: 'battery', gx: 23, gz: 7, label: 'El Feneri Pili' },
  { id: 'bat_6', kind: 'battery', gx: 30, gz: 4, label: 'El Feneri Pili' },
  { id: 'bat_7', kind: 'battery', gx: 16, gz: 18, label: 'El Feneri Pili' },
  { id: 'bat_8', kind: 'battery', gx: 6, gz: 24, label: 'El Feneri Pili' },
  { id: 'bat_9', kind: 'battery', gx: 2, gz: 8, label: 'El Feneri Pili' },
  { id: 'bat_10', kind: 'battery', gx: 20, gz: 24, label: 'El Feneri Pili' },
];

// Interactive objective stations
export const STATIONS = {
  generator: { gx: 30, gz: 24, label: 'Jeneratör Panosu' },
  exitSwitch: { gx: 27, gz: 25, label: 'Acil Kilit Şalteri' },
  archiveSafe: { gx: 3, gz: 4, label: 'Arşiv Kasası' },
  chapelAltar: { gx: 22, gz: 2, label: 'Şapel Sunağı' },
  exitGate: { gx: 16.5, gz: 15, label: 'Ana Çıkış Kapısı' },
};

export const STALKER_PATROL_WAYPOINTS: Array<{ gx: number; gz: number }> = [
  { gx: 16, gz: 7 },
  { gx: 28, gz: 7 },
  { gx: 28, gz: 18 },
  { gx: 16, gz: 18 },
  { gx: 5, gz: 18 },
  { gx: 5, gz: 7 },
  { gx: 10, gz: 13 },
  { gx: 22, gz: 13 },
  { gx: 23, gz: 23 },
  { gx: 28, gz: 23 },
  { gx: 6, gz: 23 },
  { gx: 3, gz: 12 },
  { gx: 29, gz: 12 },
  { gx: 16, gz: 2 },
];

export const MAP_WING_LABELS: Array<{ name: string; x: number; z: number; wing: WingId }> = [
  { name: 'Arşiv', x: 4.5 / MAP_WIDTH, z: 3.2 / MAP_HEIGHT, wing: 'archive' },
  { name: 'Başhekim', x: 11.8 / MAP_WIDTH, z: 3.2 / MAP_HEIGHT, wing: 'office' },
  { name: 'Şapel', x: 22 / MAP_WIDTH, z: 3.2 / MAP_HEIGHT, wing: 'chapel' },
  { name: 'Ameliyat', x: 28.8 / MAP_WIDTH, z: 3.2 / MAP_HEIGHT, wing: 'surgery' },
  { name: 'Batı Koğuşu', x: 4.5 / MAP_WIDTH, z: 12.8 / MAP_HEIGHT, wing: 'ward' },
  { name: 'Giriş Holü', x: 16.8 / MAP_WIDTH, z: 13.2 / MAP_HEIGHT, wing: 'hall' },
  { name: 'Doğu Koğuşu', x: 28.8 / MAP_WIDTH, z: 12.8 / MAP_HEIGHT, wing: 'ward' },
  { name: 'Morg', x: 6.2 / MAP_WIDTH, z: 23.2 / MAP_HEIGHT, wing: 'morgue' },
  { name: 'Çamaşırhane', x: 23.2 / MAP_WIDTH, z: 23.2 / MAP_HEIGHT, wing: 'laundry' },
  { name: 'Jeneratör', x: 29 / MAP_WIDTH, z: 23.2 / MAP_HEIGHT, wing: 'generator' },
];
