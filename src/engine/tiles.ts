// 牌の種類は 0..33 の整数で表す（34種）
//  0-8   : 1m-9m（萬子）
//  9-17  : 1p-9p（筒子）
//  18-26 : 1s-9s（索子）
//  27-33 : 東 南 西 北 白 發 中（字牌）
// 表記は「111m555p999s1z1z1z2z2z」のような形式（1z=東 … 5z=白 6z=發 7z=中）。

export const KIND_COUNT = 34;
export const COPIES_PER_KIND = 4;
export const WALL_SIZE = KIND_COUNT * COPIES_PER_KIND; // 136

const SUIT_BASE: Record<string, number> = { m: 0, p: 9, s: 18, z: 27 };
const HONOR_LABEL = ['東', '南', '西', '北', '白', '發', '中'];

export function kindOf(code: string): number {
  const m = /^([1-9])([mpsz])$/.exec(code);
  if (!m) throw new Error(`invalid tile code: ${code}`);
  const d = Number(m[1]);
  const suit = m[2];
  if (suit === 'z' && d > 7) throw new Error(`invalid honor code: ${code}`);
  if (suit !== 'z' && d > 9) throw new Error(`invalid tile code: ${code}`);
  return SUIT_BASE[suit] + d - 1;
}

export function codeOf(kind: number): string {
  if (kind < 0 || kind >= KIND_COUNT) throw new Error(`invalid kind: ${kind}`);
  if (kind >= 27) return `${kind - 26}z`;
  const suit = kind < 9 ? 'm' : kind < 18 ? 'p' : 's';
  return `${(kind % 9) + 1}${suit}`;
}

/** 画面表示用のラベル（字牌は漢字、数牌は表記のまま） */
export function labelOf(kind: number): string {
  return kind >= 27 ? HONOR_LABEL[kind - 27] : codeOf(kind);
}

export function isHonor(kind: number): boolean {
  return kind >= 27;
}

export function isTerminal(kind: number): boolean {
  return kind < 27 && (kind % 9 === 0 || kind % 9 === 8);
}

/**
 * 表記文字列から34種のカウント配列を作る。
 * 「123m」のように数字をまとめて書いてよい（1m2m3m と同じ）。
 */
export function parseHand(text: string): number[] {
  const counts = new Array<number>(KIND_COUNT).fill(0);
  const re = /([1-9]+)([mpsz])/g;
  const cleaned = text.replace(/\s+/g, '');
  if (cleaned.replace(re, '') !== '') {
    throw new Error(`invalid hand notation: ${text}`);
  }
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    for (const d of m[1]) {
      counts[kindOf(d + m[2])]++;
    }
  }
  return counts;
}

/** カウント配列を種類の配列に展開する（昇順） */
export function expandCounts(counts: readonly number[]): number[] {
  const out: number[] = [];
  for (let k = 0; k < KIND_COUNT; k++) {
    for (let i = 0; i < counts[k]; i++) out.push(k);
  }
  return out;
}

/** 山に入る全136枚分のカウント（各34種4枚ずつ） */
export function fullCounts(): number[] {
  return new Array<number>(KIND_COUNT).fill(COPIES_PER_KIND);
}
