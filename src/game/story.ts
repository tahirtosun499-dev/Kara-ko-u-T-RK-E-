import type { ActNumber, LoreNoteData, SavedStats, SaveCheckpoint, WingId } from './types';

export const WING_NAMES: Record<WingId, string> = {
  hall: 'Giriş Holü',
  generator: 'Jeneratör Dairesi',
  laundry: 'Çamaşırhane',
  archive: 'Arşiv ve Kütüphane',
  office: 'Başhekim Odası',
  ward: 'Hasta Koğuşları',
  chapel: 'Karanlık Şapel',
  surgery: 'Ameliyathane',
  morgue: 'Soğuk Morg',
};

export const ACT_TITLES: Record<ActNumber, string> = {
  1: 'Bölüm I · Karanlık Akım',
  2: 'Bölüm II · Yasak Arşiv',
  3: 'Bölüm III · Sönük Mumlar',
  4: 'Bölüm IV · Soğuk Çekmece',
  5: 'Bölüm V · Son Kaçış',
};

export const SAFE_CODE: [string, string, string, string] = ['4', '1', '9', '7'];

export const TOTAL_FUSES = 4;
export const TOTAL_CANDLES = 5;
export const TOTAL_NOTES = 8;

export const LORE_NOTES: Record<string, LoreNoteData> = {
  note_reception: {
    id: 'note_reception',
    title: 'Nöbetçi Hemşire Kaydı',
    date: '14 Kasım 1987',
    location: 'Giriş Holü',
    paragraphs: [
      'Gece vardiyasında koridor lambaları üç kez sönüp yandı. Bodrumdan gelen uğultu kesildi ve bütün manyetik kapılar kilitlendi.',
      'Dışarı çıkmak için önce Jeneratör Dairesindeki panoya DÖRT (4) yedek sigortayı takmalıyız. Sigortalar çamaşırhane, doğu koğuşu, batı koğuşu ve kuzey koridorunda bırakıldı.',
      'Dikkat et... Uzun boylu bir şey zaten koridorlarda geziyor. Onu gördüğünde koşma, en yakın metal dolaba saklan ve fenerini söndür.',
    ],
  },
  note_generator: {
    id: 'note_generator',
    title: 'Teknisyen Rıfat\'ın Notu',
    date: '15 Kasım 1987',
    location: 'Jeneratör Dairesi',
    paragraphs: [
      'Jeneratörü yeniden çalıştırdım ama elektrik geldiği an uzak koğuşlarda bir çığlık yankılandı. Sanki karanlığın içindeki yaratık daha da hızlandı.',
      'Arşiv kasasının şifresini dört parçaya böldüler. Önce kuzey koridorundaki pirinç anahtarı almadan başhekim odasına giremezsin.',
      'Çıkış kapısının acil durum şalteri de bu odanın köşesinde. En sonunda buraya dönüp şalteri indirmen gerekecek.',
    ],
  },
  note_clue_1: {
    id: 'note_clue_1',
    title: 'Yırtık Arşiv Dosyası (I)',
    date: '16 Kasım 1987',
    location: 'Arşiv ve Kütüphane',
    codeDigit: '4',
    paragraphs: [
      'Dosya No: 19 — Hasta, gece yarısı saat tam DÖRT (4) olduğunda duvara tırnaklarıyla aynı şekli çiziyor: üç kesişen çizgi ve bir kapı.',
      'Doktorlar gözlerinin ışığı yansıtmadığını söylüyor. Beklenmedik anda yüzünü görebilirsin... ama asla ona doğru yürüme.',
    ],
  },
  note_clue_2: {
    id: 'note_clue_2',
    title: 'Başhekimin Mektubu (II)',
    date: '17 Kasım 1987',
    location: 'Başhekim Odası',
    codeDigit: '1',
    paragraphs: [
      'Kasanın ikinci rakamı BİR (1). Bu hastanede yalnızca tek bir şeyin ölmediğini sonunda anladım.',
      'Şapel kapısını mühürledim. İçeri girince BEŞ (5) ritüel mumunu sunağa koy; ancak o zaman soğuk morgun sürgüsü çözülecektir.',
    ],
  },
  note_clue_3: {
    id: 'note_clue_3',
    title: 'Hasta 19\'un Günlüğü (III)',
    date: '18 Kasım 1987',
    location: 'Hasta Koğuşları',
    codeDigit: '9',
    paragraphs: [
      'Beni DOKUZ (9) numaralı hücreye kapattılar. Kasanın üçüncü rakamını unutmamaları için tavanın altına kazıdım.',
      'Şimdi ben de onların dolaplarının önünden geçiyorum. Nefeslerini duyuyorum. Kapakların arkasında titrediğinizi biliyorum...',
    ],
  },
  note_clue_4: {
    id: 'note_clue_4',
    title: 'Gece Bekçisinin Telsiz Kaydı (IV)',
    date: '18 Kasım 1987',
    location: 'Güney Koridoru',
    codeDigit: '7',
    paragraphs: [
      'Saat YEDİ (7) olmadan bütün pencereler karardı. Son şifre rakamı bu: 7.',
      'Biri dolabımın kapağına yumruk attı ama açtığımda koridor bomboştu. Gözlerimi kapattığımda hâlâ o yüzü görüyorum.',
    ],
  },
  note_surgery: {
    id: 'note_surgery',
    title: 'Cerrahın Son Kaydı',
    date: '19 Kasım 1987',
    location: 'Ameliyathane',
    paragraphs: [
      'Morgdaki demir çıkış anahtarını çelik çekmeceye kilitledik. Çekmece anahtarını burada, ameliyathane masasının yakınına bıraktım.',
      'Anahtarı aldığında ne olursa olsun sessiz kal. Koridor lambaları söndüğünde o çok yakınında demektir.',
    ],
  },
  note_morgue: {
    id: 'note_morgue',
    title: 'Adli Tabip Raporu',
    date: '19 Kasım 1987',
    location: 'Soğuk Morg',
    paragraphs: [
      'Çıkış kapısının demir anahtarını en soğuk çekmeceye sakladım. Ama tek başına anahtar yetmiyor.',
      'Kırmızı alarm çaldığında önce Jeneratör Dairesine koşup Acil Kilit Şalterini indir, sonra Giriş Holündeki büyük kapıdan kaç!',
    ],
  },
};

const STORAGE_KEY = 'kara_kogus_save_v2';

export function loadSavedStats(): SavedStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { bestTimeSeconds: null, deathCount: 0, checkpoint: null };
    }
    const parsed = JSON.parse(raw) as Partial<SavedStats>;
    return {
      bestTimeSeconds: typeof parsed.bestTimeSeconds === 'number' ? parsed.bestTimeSeconds : null,
      deathCount: typeof parsed.deathCount === 'number' ? parsed.deathCount : 0,
      checkpoint: parsed.checkpoint ?? null,
    };
  } catch {
    return { bestTimeSeconds: null, deathCount: 0, checkpoint: null };
  }
}

export function saveStats(stats: SavedStats): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}

export function saveCheckpoint(checkpoint: SaveCheckpoint): SavedStats {
  const current = loadSavedStats();
  const next: SavedStats = {
    ...current,
    checkpoint,
  };
  saveStats(next);
  return next;
}

export function clearCheckpoint(): SavedStats {
  const current = loadSavedStats();
  const next: SavedStats = {
    ...current,
    checkpoint: null,
  };
  saveStats(next);
  return next;
}

export function recordDeath(): SavedStats {
  const current = loadSavedStats();
  const next: SavedStats = {
    ...current,
    deathCount: current.deathCount + 1,
  };
  saveStats(next);
  return next;
}

export function recordVictory(elapsedSeconds: number): SavedStats {
  const current = loadSavedStats();
  const bestTimeSeconds =
    current.bestTimeSeconds === null
      ? elapsedSeconds
      : Math.min(current.bestTimeSeconds, elapsedSeconds);
  const next: SavedStats = {
    bestTimeSeconds,
    deathCount: current.deathCount,
    checkpoint: null,
  };
  saveStats(next);
  return next;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
