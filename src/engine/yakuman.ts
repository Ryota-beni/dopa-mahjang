// 役満判定。このゲームは「役満でなければ和了できない」ので、役満判定だけで和了可否が決まる。
//
// 倍率の数え方（ユーザー定義）: 通常役満=1、2倍役満=2、役満の複合は足し算。
//   2倍: 大四喜、四暗刻単騎、国士無双13面待ち、大車輪
//   1倍: それ以外の役満（国士無双、四暗刻、大三元、小四喜、字一色、緑一色、清老頭、九蓮宝燈、四槓子、天和、地和）
//   1倍（ローカル役満）: 大七星（字牌の七対子）、小車輪（1p〜7p・3p〜9pの七対子）、人和（自分が引く前のロン）
//
// 置き換え規則: 四暗刻単騎は四暗刻の代わり（1+2ではなく2）、国士13面は国士無双の代わり、
//               大四喜がある場合は小四喜は付かない。

import { KIND_COUNT } from './tiles';

export interface WinInput {
  /** 手牌のカウント（34種）。副露はなし。暗槓の分は含めない。和了牌を含む */
  closed: number[];
  /** 暗槓した牌の種類（1要素が1カン）。省略時は0カン */
  kans?: number[];
  /** 和了牌の種類 */
  winTile: number;
  /** ツモ和了なら true、ロン和了なら false */
  tsumo: boolean;
  /** 親の第一ツモ和了（天和） */
  tenhou?: boolean;
  /** 子の第一ツモ和了（地和） */
  chiihou?: boolean;
  /** 人和（ローカル役満）: 自分が一度も引く前の捨て牌でのロン和了（ツモなら付かない） */
  renhou?: boolean;
}

export interface YakumanHit {
  name: string;
  count: number;
}

export interface WinResult {
  isWin: boolean;
  multiplier: number;
  yakuman: YakumanHit[];
}

const WIND_KINDS = [27, 28, 29, 30];
const DRAGON_KINDS = [31, 32, 33];
const GREEN_KINDS = new Set([19, 20, 21, 23, 25, 32]); // 2s3s4s6s8s發
const TERMINAL_KINDS = new Set([0, 8, 9, 17, 18, 26]);
const KOKUSHI_KINDS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
const CHUUREN_PATTERN = [3, 1, 1, 1, 1, 1, 1, 1, 3];

interface Meld {
  kind: number; // 刻子なら牌種、順子なら最小の牌種
  triplet: boolean;
}

interface Decomp {
  pair: number;
  melds: Meld[];
}

// 残りの牌を need 組の面子に分解する（再帰）
function* extract(c: number[], need: number, melds: Meld[], pair: number): Generator<Decomp> {
  const i = c.findIndex((x) => x > 0);
  if (i === -1) {
    if (need === 0) yield { pair, melds: melds.slice() };
    return;
  }
  if (need === 0) return;

  if (c[i] >= 3) {
    c[i] -= 3;
    melds.push({ kind: i, triplet: true });
    yield* extract(c, need - 1, melds, pair);
    melds.pop();
    c[i] += 3;
  }
  // 順子（数牌のみ、先頭が 1-7）
  if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--;
    c[i + 1]--;
    c[i + 2]--;
    melds.push({ kind: i, triplet: false });
    yield* extract(c, need - 1, melds, pair);
    melds.pop();
    c[i]++;
    c[i + 1]++;
    c[i + 2]++;
  }
}

// 雀頭＋面子への全分解
function* decompositions(counts: readonly number[], need: number): Generator<Decomp> {
  const c = counts.slice();
  for (let p = 0; p < KIND_COUNT; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2;
    yield* extract(c, need, [], p);
    c[p] += 2;
  }
}

// 面子分解に対する役満（4面子＋雀頭の形で判定するもの）
function decompYaku(d: Decomp, kans: number[], winTile: number, tsumo: boolean): YakumanHit[] {
  const melds: Meld[] = [...d.melds, ...kans.map((k) => ({ kind: k, triplet: true }))];
  const triplets = melds.filter((m) => m.triplet);

  const kindSet = new Set<number>([d.pair]);
  for (const m of melds) {
    kindSet.add(m.kind);
    if (!m.triplet) {
      kindSet.add(m.kind + 1);
      kindSet.add(m.kind + 2);
    }
  }
  const kinds = [...kindSet];

  const out: YakumanHit[] = [];

  // 四暗刻系: 全面子が刻子（暗刻）であること。
  // ロン和了で和了牌を含む刻子は明刻扱いになるので四暗刻は成立しない（単騎を除く）。
  const allTriplets = melds.every((m) => m.triplet);
  const tanki = d.pair === winTile;
  const concealed = allTriplets && (tsumo || !triplets.some((m) => m.kind === winTile));
  if (concealed && tanki) {
    out.push({ name: '四暗刻単騎', count: 2 });
  } else if (concealed) {
    out.push({ name: '四暗刻', count: 1 });
  }

  const windTriplets = triplets.filter((m) => WIND_KINDS.includes(m.kind)).length;
  const dragonTriplets = triplets.filter((m) => DRAGON_KINDS.includes(m.kind)).length;

  if (windTriplets === 4) {
    out.push({ name: '大四喜', count: 2 });
  } else if (windTriplets === 3 && WIND_KINDS.includes(d.pair)) {
    out.push({ name: '小四喜', count: 1 });
  }
  if (dragonTriplets === 3) {
    out.push({ name: '大三元', count: 1 });
  }
  if (kinds.every((k) => k >= 27)) {
    out.push({ name: '字一色', count: 1 });
  }
  if (kinds.every((k) => GREEN_KINDS.has(k))) {
    out.push({ name: '緑一色', count: 1 });
  }
  if (kinds.every((k) => TERMINAL_KINDS.has(k))) {
    out.push({ name: '清老頭', count: 1 });
  }
  return out;
}

// 国士無双（13種すべて1枚以上、そのうち1種だけ2枚）
function kokushiYaku(closed: readonly number[], winTile: number): YakumanHit[] | null {
  // 国士の牌種以外が1枚でもあれば不成立（残りの1枚が数牌などの場合を弾く）
  for (let k = 0; k < KIND_COUNT; k++) {
    if (!KOKUSHI_KINDS.includes(k) && closed[k] > 0) return null;
  }
  if (!KOKUSHI_KINDS.every((k) => closed[k] >= 1)) return null;
  const pre = closed.slice();
  pre[winTile]--;
  // 和了牌を除いた13枚が13種すべて1枚ずつなら13面待ち
  const thirteenSided = KOKUSHI_KINDS.every((k) => pre[k] === 1);
  return thirteenSided
    ? [{ name: '国士無双13面', count: 2 }]
    : [{ name: '国士無双', count: 1 }];
}

// 大七星（字牌7種をそれぞれ2枚ずつ＝字牌の七対子。数牌は含まない）
function daichiiseiYaku(closed: readonly number[]): YakumanHit[] | null {
  for (let k = 0; k < 27; k++) if (closed[k] > 0) return null;
  for (let k = 27; k < KIND_COUNT; k++) if (closed[k] !== 2) return null;
  return [{ name: '大七星', count: 1 }];
}

// 筒子の連続する7種（lo〜hi の種類番号）をそれぞれ2枚ずつ、ほかの牌は含まない形（七対子）
function pinzuPairRun(closed: readonly number[], lo: number, hi: number): boolean {
  for (let k = 0; k < KIND_COUNT; k++) {
    const inRun = k >= lo && k <= hi;
    if (inRun ? closed[k] !== 2 : closed[k] !== 0) return false;
  }
  return true;
}

// 大車輪（筒子の2〜8を各2枚ずつ＝2倍）
function daichirinYaku(closed: readonly number[]): YakumanHit[] | null {
  return pinzuPairRun(closed, 10, 16) ? [{ name: '大車輪', count: 2 }] : null; // 2p〜8p
}

// 小車輪（筒子の1〜7、または3〜9を各2枚ずつ＝1倍）
function shouSharinYaku(closed: readonly number[]): YakumanHit[] | null {
  return pinzuPairRun(closed, 9, 15) || pinzuPairRun(closed, 11, 17) ? [{ name: '小車輪', count: 1 }] : null;
}

// 九蓮宝燈（同一色、1112345678999 に任意の同色牌が1枚加わった形）
function chuurenYaku(closed: readonly number[]): YakumanHit[] | null {
  for (let s = 0; s < 3; s++) {
    const base = s * 9;
    let outside = 0;
    for (let k = 0; k < KIND_COUNT; k++) {
      if (k < base || k >= base + 9) outside += closed[k];
    }
    if (outside > 0) continue;
    let ok = true;
    let excess = 0;
    for (let i = 0; i < 9; i++) {
      const c = closed[base + i];
      if (c < CHUUREN_PATTERN[i]) {
        ok = false;
        break;
      }
      excess += c - CHUUREN_PATTERN[i];
    }
    if (ok && excess === 1) return [{ name: '九蓮宝燈', count: 1 }];
  }
  return null;
}

export function evaluateWin(input: WinInput): WinResult {
  const kans = input.kans ?? [];
  const closed = input.closed;
  const winTile = input.winTile;
  const expectedTiles = 14 - 3 * kans.length;
  const total = closed.reduce((a, b) => a + b, 0);

  if (closed.length !== KIND_COUNT) throw new Error('closed must have 34 entries');
  if (total !== expectedTiles) {
    throw new Error(`closed tiles must be ${expectedTiles}, got ${total}`);
  }
  if (closed[winTile] < 1) throw new Error('winTile must be in closed tiles');
  if (closed.some((c) => c > 4)) return noWin();

  const tsumo = input.tsumo;
  const tenhou = !!input.tenhou && tsumo;
  const chiihou = !!input.chiihou && tsumo;

  // どの形にも関係なく付く役満
  const universal: YakumanHit[] = [];
  if (kans.length === 4) universal.push({ name: '四槓子', count: 1 });
  if (tenhou) universal.push({ name: '天和', count: 1 });
  if (chiihou) universal.push({ name: '地和', count: 1 });
  if (input.renhou && !tsumo) universal.push({ name: '人和', count: 1 });

  const candidates: YakumanHit[][] = [];

  // 国士・九蓮・大七星は面子分解を使わない形
  if (kans.length === 0) {
    const kokushi = kokushiYaku(closed, winTile);
    if (kokushi) candidates.push(kokushi);
    const chuuren = chuurenYaku(closed);
    if (chuuren) candidates.push(chuuren);
    const daichiisei = daichiiseiYaku(closed);
    if (daichiisei) candidates.push(daichiisei);
    const daichirin = daichirinYaku(closed);
    if (daichirin) candidates.push(daichirin);
    const shouSharin = shouSharinYaku(closed);
    if (shouSharin) candidates.push(shouSharin);
  }

  // 面子分解の形（和了形として成立しているもののみ）
  for (const d of decompositions(closed, 4 - kans.length)) {
    candidates.push(decompYaku(d, kans, winTile, tsumo));
  }

  let best: YakumanHit[] = [];
  let bestSum = 0;
  for (const cand of candidates) {
    const list = [...cand, ...universal];
    const sum = list.reduce((a, h) => a + h.count, 0);
    if (sum > bestSum) {
      best = list;
      bestSum = sum;
    }
  }

  if (bestSum === 0) return noWin();
  return { isWin: true, multiplier: bestSum, yakuman: best };
}

function noWin(): WinResult {
  return { isWin: false, multiplier: 0, yakuman: [] };
}
