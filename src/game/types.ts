export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'note'
  | 'keypad'
  | 'map'
  | 'jumpscare'
  | 'ending_cinematic'
  | 'gameover'
  | 'victory';

export type WingId =
  | 'hall'
  | 'generator'
  | 'laundry'
  | 'archive'
  | 'office'
  | 'ward'
  | 'chapel'
  | 'surgery'
  | 'morgue';

export type ItemKind =
  | 'fuse'
  | 'brass_key'
  | 'code_clue'
  | 'candle'
  | 'morgue_drawer_key'
  | 'exit_key'
  | 'battery'
  | 'note';

export type DoorId =
  | 'exit_gate'
  | 'generator_wing'
  | 'archive_wing'
  | 'office_door'
  | 'chapel_wing'
  | 'morgue_wing';

export type ActNumber = 1 | 2 | 3 | 4 | 5;

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface LoreNoteData {
  id: string;
  title: string;
  date: string;
  location: string;
  paragraphs: string[];
  codeDigit?: string;
}

export interface SaveCheckpoint {
  act: ActNumber;
  elapsedSeconds: number;
  fusesCollected: number;
  fusesPlaced: number;
  hasBrassKey: boolean;
  cluesFound: string[];
  safeUnlocked: boolean;
  candlesCollected: number;
  candlesPlaced: number;
  chapelCleansed: boolean;
  hasMorgueDrawerKey: boolean;
  hasExitKey: boolean;
  exitSwitchPulled: boolean;
  notesRead: string[];
  battery: number;
  playerGridX: number;
  playerGridZ: number;
  savedAt: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  act: ActNumber;
  actTitle: string;
  objectiveText: string;
  wingName: string;
  elapsedSeconds: number;
  battery: number;
  flashlightOn: boolean;
  stamina: number;
  isCrouching: boolean;
  isHiding: boolean;
  isPointerLocked: boolean;
  dangerLevel: number; // 0..1 proximity & chase tension
  isChased: boolean;
  unexpectedScareActive: boolean;
  unexpectedScareId: number;
  silenceDropActive: boolean;
  vhsGlitchActive: boolean;
  interactPrompt: string | null;
  toastMessage: string | null;
  // Progression (5 Acts, ~15-20 min)
  fusesCollected: number;
  fusesPlaced: number;
  hasBrassKey: boolean;
  cluesFound: string[];
  safeCodeDigits: [string, string, string, string];
  safeUnlocked: boolean;
  candlesCollected: number;
  candlesPlaced: number;
  chapelCleansed: boolean;
  hasMorgueDrawerKey: boolean;
  hasExitKey: boolean;
  exitSwitchPulled: boolean;
  notesRead: string[];
  scaresSurvived: number;
  jumpscareCount: number;
  sealsCompleted: number; // 0..5
  activeNote: LoreNoteData | null;
  // Map info (normalized 0..1)
  playerNormX: number;
  playerNormZ: number;
  playerYaw: number;
  // Settings / Meta
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  hasCheckpoint: boolean;
  bestTimeSeconds: number | null;
  deathCount: number;
}

export interface SavedStats {
  bestTimeSeconds: number | null;
  deathCount: number;
  checkpoint: SaveCheckpoint | null;
}
