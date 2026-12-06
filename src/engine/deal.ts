// 山の生成（4人分の目標形を同時に仕込む）と、1局の検証シミュレーション。
//
// 前提（v1）:
//   - 座席は 0..3。親は座席0。プレイヤーは座席0（地和のみ座席1、その場合は親はAI）。
//   - 山の並び: 配牌は 4*j+s（j=0..12）で各座席13枚。親は山[52]を14枚目として引き、
//     ターン t（t>=1）で座席 t%4 が 山[52+t] を引く。ターン0は親の打牌のみ。
//   - 打牌方針（全員共通）: 引いた牌が目標形より余分ならそれを切る。なければ余分な牌を1つ切る。
//     目標形（R）の牌は切らない。これが「適切な打牌」の定義。
//   - 和了: ツモ（全員）とロン（ほかの座席の捨て牌で、その時点の手牌が和了形なら）。
//   - 鳴き・リーチ・カンはなし。
//
// 保証したいこと: プレイヤーが適切に打てば、想定した役満で必ず最初に上がれる。
//   - プレイヤーの目標形の牌を、想定どおりのターンに配置する。
//   - AIは目標形（1倍のツモ系）を持ち、そのツモは必ずプレイヤーの和了より後。
//   - 和了より前のすべての捨て牌は「どの座席の和了形にもならない牌（安全牌）」にする。
//   - 実際に1局回して、最初の和了が想定どおりかを確認してから採用する。

import { evaluateWin, type WinResult } from './yakuman';
import {
  COPIES_PER_KIND,
  KIND_COUNT,
  WALL_SIZE,
  expandCounts,
  fullCounts,
  kindOf,
  parseHand,
} from './tiles';
import { randInt, shuffle, type Rng } from './rng';
import { TEMPLATES, type Template } from './templates';

/** 親の14枚目（ターン0）の山位置 */
export const DEALER_EXTRA_SLOT = 52;
/** 最大ターン数（52+83=135 が山の最後） */
export const MAX_TURN = 83;
/** プレイヤーが山から引く目標牌の最大枚数（これを超えると AI の和了が間に合わなくなる） */
const MIN_PLAYER_DRAWS = 7;
const MAX_PLAYER_DRAWS = 10;
/** 目標牌のあいだに挟む不要牌（安全牌）のツモの最大枚数（AI）。連続して目標牌ばかり来ないようにする */
const AI_JUNK_MAX = 3;
/** プレイヤーの和了までのツモ（pDT）は最大19枚目まで（親の4,8,…,80）なので、その範囲に収める */
const MAX_PLAYER_PRE_DRAWS = 19;
/** AIが目標牌を引く枚数の上積み（最小枚数からこの分だけ余裕を持たせる） */
const AI_DRAW_SLACK = 2;
/** AIの候補: ツモで上がれる形（天和・地和・人和は特殊条件なので除外、ローカル役満も除外） */
const AI_POOL: Template[] = TEMPLATES.filter((t) => t.win === 'tsumo' && !t.special && !t.local);

/** 各座席が最初に引くターン（親は4、ほかは座席番号） */
const FIRST_DRAW_TURN = [4, 1, 2, 3];

/**
 * 座席 seat が、ターン turn の捨て牌でロンされたとき、まだ一度も引いていないか（人和の条件）。
 * 親は配牌の14枚目（ターン0）を引いた扱いではなく、ターン4の初ツモが最初の引き。
 */
export function beforeFirstDraw(seat: number, turn: number): boolean {
  return turn < FIRST_DRAW_TURN[seat];
}

export interface SeatPlan {
  seat: number;
  templateId: string;
  win: 'ron' | 'tsumo';
  multiplier: number;
  /** この座席の和了ターン（ツモの場合は自分のツモ、ロンの場合はそのターンの捨て牌） */
  winTurn: number;
  /** 目標形（和了牌を除く13枚のカウント） */
  target: number[];
}

export interface Plan {
  /** 山（先頭から順に引かれる牌の種類、136要素） */
  wall: number[];
  /** プレイヤーの座席 */
  player: number;
  /** 最初の和了（想定どおりのもの） */
  winTurn: number;
  win: 'ron' | 'tsumo';
  multiplier: number;
  templateId: string;
  /** 全座席の計画 */
  seats: SeatPlan[];
}

export interface SimWin {
  turn: number;
  seat: number;
  win: 'ron' | 'tsumo';
  multiplier: number;
  yaku: string[];
}

export type SimResult = { ok: true; win: SimWin } | { ok: false; reason: string };

function judge(counts: number[], winTile: number, tsumo: boolean, tenhou = false, chiihou = false, renhou = false): WinResult {
  return evaluateWin({ closed: counts, winTile, tsumo, tenhou, chiihou, renhou });
}

/** 配列から k 個をランダムに選ぶ（元の順序＝ターン順で返す） */
function pickSubset(arr: readonly number[], k: number, rng: Rng): number[] {
  const idx = arr.map((_, i) => i);
  shuffle(idx, rng);
  return idx
    .slice(0, k)
    .sort((a, b) => a - b)
    .map((i) => arr[i]);
}

/** 配牌（親は14枚、ほかは13枚）を座席ごとのカウントで返す */
export function initialHands(wall: readonly number[]): number[][] {
  const hands = [0, 1, 2, 3].map(() => new Array<number>(KIND_COUNT).fill(0));
  for (let s = 0; s < 4; s++) {
    for (let j = 0; j < 13; j++) hands[s][wall[4 * j + s]]++;
  }
  hands[0][wall[DEALER_EXTRA_SLOT]]++;
  return hands;
}

/** 座席 seat が引くターン（ターン0の親は除く） */
export function drawTurns(seat: number): number[] {
  const out: number[] = [];
  for (let t = 1; t <= MAX_TURN; t++) if (t % 4 === seat) out.push(t);
  return out;
}

/** 打牌: 引いた牌が余分ならそれ、なければ余分な牌を1つ */
export function chooseDiscard(hand: readonly number[], target: readonly number[], drawn: number): number {
  if (hand[drawn] > target[drawn]) return drawn;
  for (let k = 0; k < KIND_COUNT; k++) {
    if (hand[k] > target[k]) return k;
  }
  return -1;
}

/**
 * 山を実際に1局回して、最初の和了を返す。
 *   - 各座席は引いた牌で和了できればツモ和了（ターン0の親は天和、子の初ツモは地和）
 *   - 捨て牌は、ほかの座席が和了形になればロン和了（最初に成立した座席が和了）
 */
export function simulateRound(wall: readonly number[], targets: readonly number[][], player: number): SimResult {
  // 各座席13枚から始める。親はターン0で山[52]を引いて14枚になる
  const hands = [0, 1, 2, 3].map(() => new Array<number>(KIND_COUNT).fill(0));
  for (let s = 0; s < 4; s++) {
    for (let j = 0; j < 13; j++) hands[s][wall[4 * j + s]]++;
  }

  for (let t = 0; t <= MAX_TURN; t++) {
    const seat = t % 4;
    const drawn = wall[DEALER_EXTRA_SLOT + t];
    hands[seat][drawn]++;

    const tenhou = t === 0 && seat === 0;
    const chiihou = t === seat && seat !== 0;
    const own = judge(hands[seat], drawn, true, tenhou, chiihou);
    if (own.isWin) {
      return {
        ok: true,
        win: {
          turn: t,
          seat,
          win: 'tsumo',
          multiplier: own.multiplier,
          yaku: own.yakuman.map((h) => h.name),
        },
      };
    }

    const d = chooseDiscard(hands[seat], targets[seat], drawn);
    if (d < 0) return { ok: false, reason: `no discard candidate at turn ${t}` };
    hands[seat][d]--;

    // この捨て牌でほかの座席がロンできるか（座席順で最初に成立したものを採用）
    for (let y = 0; y < 4; y++) {
      if (y === seat) continue;
      const cand = hands[y].slice();
      cand[d]++;
      const r = judge(cand, d, false, false, false, beforeFirstDraw(y, t));
      if (r.isWin) {
        return {
          ok: true,
          win: { turn: t, seat: y, win: 'ron', multiplier: r.multiplier, yaku: r.yakuman.map((h) => h.name) },
        };
      }
    }
  }
  return { ok: false, reason: `no win within ${MAX_TURN} turns` };
}

/** 萬・筒・索の並びを入れ替える（字牌はそのまま）。緑一色は索子固定なので入れ替えない */
const SUIT_PERMS: number[][] = [
  [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
];
function permuteKinds(kinds: number[], perm: number[]): number[] {
  return kinds.map((k) => {
    if (k >= 27) return k;
    return perm[Math.floor(k / 9)] * 9 + (k % 9);
  });
}

/** テンプレートの手牌と和了牌を、色の並び替え付きで取り出す */
function templateParts(tpl: Template, perm: number[]): { R: number[]; wt: number; all: number[] } {
  const kinds = permuteKinds(expandCounts(parseHand(tpl.hand)), perm);
  const wt = permuteKinds([kindOf(tpl.winTile)], perm)[0];
  const wi = kinds.indexOf(wt);
  if (wi < 0) throw new Error(`winTile ${tpl.winTile} not in hand of ${tpl.id}`);
  const R = kinds.slice(0, wi).concat(kinds.slice(wi + 1));
  return { R, wt, all: kinds };
}

function randomPerm(tpl: Template, rng: Rng): number[] {
  // 緑一色は索子でしか成立しないので並び替えない
  if (tpl.id.startsWith('ryuuiisou')) return [0, 1, 2];
  return SUIT_PERMS[randInt(rng, 0, SUIT_PERMS.length - 1)];
}

/** 1回の試行。失敗なら null */
function tryPlan(tpl: Template, rng: Rng): Plan | null {
  const player = tpl.special === 'chiihou' ? 1 : 0;

  // ---- プレイヤーの目標 ----
  const pPerm = randomPerm(tpl, rng);
  const pParts = templateParts(tpl, pPerm);
  const pR = pParts.R;
  shuffle(pR, rng);
  const pWt = pParts.wt;

  const pL = tpl.special ? 0 : randInt(rng, MIN_PLAYER_DRAWS, MAX_PLAYER_DRAWS);
  // 和了までのプレイヤーのツモ回数 = 目標牌の枚数 + 不要牌のツモ（目標牌のあいだに散らす）
  // 不要牌は目標牌の半分〜同数くらい挟む（連続して目標牌が来すぎないように）
  const pJ = tpl.special ? 0 : randInt(rng, Math.floor(pL / 2), Math.min(pL, MAX_PLAYER_PRE_DRAWS - pL));
  const pP = pL + pJ;
  const pDT = drawTurns(player);
  const pTargetTurns = pickSubset(pDT.slice(0, pP), pL, rng);
  let winTurn: number;
  if (tpl.special === 'tenhou') {
    winTurn = 0;
  } else if (tpl.win === 'tsumo') {
    winTurn = pDT[pP];
  } else {
    // ロン: 自分が最後に切ったターンの次（AIが和了牌を引いて切る）
    const lastDiscard = pP > 0 ? pDT[pP - 1] : player === 0 ? 0 : player;
    winTurn = lastDiscard + 1;
  }

  // ---- 各座席の目標（AIは1倍ツモ系、プレイヤーより後に和了する） ----
  interface Spec {
    seat: number;
    /** null は「目標なし」の座席 */
    tpl: Template | null;
    R: number[];
    wt: number;
    L: number;
    winTurn: number;
    /** 目標牌を引くターン（ロンの和了牌を切る座席は、そのターンを除く） */
    rDraws: number[];
  }
  const specs: Spec[] = [];
  // 座席ごとの使用枚数（同じ種類は4枚まで）
  const total = new Array<number>(KIND_COUNT).fill(0);
  for (const k of pR) total[k]++;
  total[pWt]++;
  for (let seat = 0; seat < 4; seat++) {
    if (seat === player) {
      specs.push({ seat, tpl, R: pR, wt: pWt, L: pL, winTurn, rDraws: [...pTargetTurns, pDT[pP]] });
      continue;
    }
    // 残りの牌で組めるAI目標を引く（同じ種類が4枚を超えないように）
    // ロンの和了牌を切る座席は、その牌の種類を目標に含めない（不要牌として切らせるため）
    const ronDiscarder = tpl.win === 'ron' && tpl.special !== 'tenhou' ? winTurn % 4 : -1;
    let pick: { tpl: Template; R: number[]; wt: number } | null = null;
    for (let attempt = 0; attempt < 400 && !pick; attempt++) {
      const at = AI_POOL[randInt(rng, 0, AI_POOL.length - 1)];
      const parts = templateParts(at, randomPerm(at, rng));
      const need = new Array<number>(KIND_COUNT).fill(0);
      for (const k of parts.R) need[k]++;
      need[parts.wt]++;
      if (seat === ronDiscarder && need[pWt] > 0) continue;
      if (need.every((c, k) => total[k] + c <= COPIES_PER_KIND)) {
        pick = { tpl: at, R: parts.R, wt: parts.wt };
        for (let k = 0; k < KIND_COUNT; k++) total[k] += need[k];
      }
    }
    if (!pick) {
      // 組める目標がない座席は「目標なし」（ツモ切りだけ、和了しない）にする
      specs.push({ seat, tpl: null, R: [], wt: -1, L: 0, winTurn: -1, rDraws: [] });
      continue;
    }
    const { R, wt } = pick;
    shuffle(R, rng);
    // ロンの和了牌を切る座席は、その回のツモを目標牌に使わない
    const DT = drawTurns(seat).filter((t) => !(seat === ronDiscarder && t === winTurn));
    // プレイヤーより後に和了する最小の枚数から、少しだけ余裕を持たせる
    // （余り牌を減らして、安全牌の不足で山が作れなくなるのを防ぐ）
    let minL = 0;
    while (minL <= 13 && DT[minL] <= winTurn) minL++;
    if (minL > 13) return null;
    const cands: number[] = [];
    for (let L = minL; L <= Math.min(13, minL + AI_DRAW_SLACK); L++) cands.push(L);
    const L = cands[randInt(rng, 0, cands.length - 1)];
    // 目標牌のあいだに不要牌のツモを挟む（和了のツモ DT[P] は目標牌より後）
    const P = Math.min(L + randInt(rng, 0, AI_JUNK_MAX), DT.length - 1);
    const rTurns = pickSubset(DT.slice(0, P), L, rng);
    specs.push({ seat, tpl: pick.tpl, R, wt, L, winTurn: DT[P], rDraws: [...rTurns, DT[P]] });
  }

  // ---- 計画済みの牌の配置 ----
  const planned = new Map<number, number>();
  const place = (slot: number, kind: number): boolean => {
    if (planned.has(slot)) return false;
    planned.set(slot, kind);
    return true;
  };
  for (const sp of specs) {
    if (sp.R.length === 0) continue; // 目標なしの座席は計画しない
    const m = 13 - sp.L;
    const init: number[] = [];
    for (let j = 0; j < 13; j++) init.push(4 * j + sp.seat);
    shuffle(init, rng);
    for (let i = 0; i < m; i++) if (!place(init[i], sp.R[i])) return null;
    for (let i = 0; i < sp.L; i++) if (!place(DEALER_EXTRA_SLOT + sp.rDraws[i], sp.R[m + i])) return null;

    let wtTurn: number;
    if (sp.seat === player && tpl.special === 'tenhou') wtTurn = 0;
    else if (sp.seat === player && tpl.win === 'ron') wtTurn = winTurn; // AIが引いて切る
    else wtTurn = sp.rDraws[sp.L];
    if (!place(DEALER_EXTRA_SLOT + wtTurn, sp.wt)) return null;
  }

  // 危険牌: どれか1座席の目標に1枚足すと和了形になる牌（その座席へのロン、あるいは誰かのツモ切りで危険）
  const danger = new Array<boolean>(KIND_COUNT).fill(false);
  for (const sp of specs) {
    if (sp.R.length === 0) continue;
    const Rc = new Array<number>(KIND_COUNT).fill(0);
    for (const k of sp.R) Rc[k]++;
    for (let k = 0; k < KIND_COUNT; k++) {
      if (Rc[k] >= COPIES_PER_KIND) continue;
      const c = Rc.slice();
      c[k]++;
      if (judge(c, k, false).isWin || judge(c, k, true).isWin) danger[k] = true;
    }
  }

  // 残りの牌
  const pool = fullCounts();
  for (let k = 0; k < KIND_COUNT; k++) pool[k] -= total[k];
  const safe: number[] = [];
  const dang: number[] = [];
  for (let k = 0; k < KIND_COUNT; k++) {
    for (let c = 0; c < pool[k]; c++) (danger[k] ? dang : safe).push(k);
  }
  shuffle(safe, rng);
  shuffle(dang, rng);

  // 「安全牌でなければならない」スロット: 和了より前に捨てられ得る牌
  //   - 親の14枚目（ターン0）
  //   - 和了ターンより前の全ツモ
  //   - 各座席の配牌の計画外の牌（余り牌）
  const forced: number[] = [];
  if (!planned.has(DEALER_EXTRA_SLOT)) forced.push(DEALER_EXTRA_SLOT);
  for (let t = 1; t < winTurn; t++) {
    const s = DEALER_EXTRA_SLOT + t;
    if (!planned.has(s)) forced.push(s);
  }
  for (let seat = 0; seat < 4; seat++) {
    for (let j = 0; j < 13; j++) {
      const s = 4 * j + seat;
      if (!planned.has(s)) forced.push(s);
    }
  }
  const forcedSet = new Set(forced);

  const free: number[] = [];
  for (let s = 0; s < WALL_SIZE; s++) {
    if (planned.has(s) || forcedSet.has(s)) continue;
    free.push(s);
  }

  if (safe.length < forced.length) return null;

  const wall = new Array<number>(WALL_SIZE).fill(-1);
  for (const [s, k] of planned) wall[s] = k;
  for (let i = 0; i < forced.length; i++) wall[forced[i]] = safe[i];

  const rest = [...safe.slice(forced.length), ...dang];
  if (rest.length !== free.length) {
    throw new Error(`slot accounting mismatch for ${tpl.id}: ${free.length} vs ${rest.length}`);
  }
  for (let i = 0; i < rest.length; i++) wall[free[i]] = rest[i];

  // ---- 検証: 1局回して、最初の和了が想定どおりか ----
  const targets = specs.map((sp) => {
    const Rc = new Array<number>(KIND_COUNT).fill(0);
    for (const k of sp.R) Rc[k]++;
    return Rc;
  });
  const sim = simulateRound(wall, targets, player);
  if (!sim.ok) return null;
  const w = sim.win;
  if (w.seat !== player || w.turn !== winTurn || w.win !== tpl.win || w.multiplier !== tpl.multiplier) {
    return null;
  }

  const seats: SeatPlan[] = specs.map((sp) => ({
    seat: sp.seat,
    templateId: sp.tpl ? sp.tpl.id : 'none',
    win: sp.seat === player ? tpl.win : 'tsumo',
    multiplier: sp.tpl ? sp.tpl.multiplier : 0,
    winTurn: sp.winTurn,
    target: targets[sp.seat],
  }));

  return {
    wall,
    player,
    winTurn,
    win: tpl.win,
    multiplier: tpl.multiplier,
    templateId: tpl.id,
    seats,
  };
}

/** テンプレートから4人分の山を組む。検証に通るまで再試行する */
export function planWall(template: Template, rng: Rng, maxAttempts = 2000): Plan {
  for (let a = 0; a < maxAttempts; a++) {
    const plan = tryPlan(template, rng);
    if (plan) return plan;
  }
  throw new Error(`failed to plan a wall for template ${template.id}`);
}
