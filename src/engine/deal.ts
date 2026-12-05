// 山の生成（プランニング）と検証シミュレーション。
//
// 前提（MVP）:
//   - 座席は 0..3。親は座席0。ツモ/ロンのプレイヤーは座席0、地和のみ座席1。
//   - 山の並び: 配牌は 4*j+s（j=0..12）で各座席13枚。親は山[52]を14枚目として引き、
//     ターン t（t>=1）で座席 t%4 が 山[52+t] を引く。ターン0は親の打牌のみ。
//   - AIは「ツモ切り」（引いた牌をそのまま切る）。鳴き・カン・リーチはなし。
//   - プレイヤーは「手牌が目標形 R より余分な牌」を切る。これが「適切な打牌」の定義。
//
// 保証したいこと: プレイヤーが適切に打てば、設計した役満（テンプレート）で必ず上がれる。
//   → 目標形の牌（R＋和了牌）を決まったタイミングで山に配置する。
//   → 途中のAIが和了牌と同じ危険牌を切らないよう、AIが引く牌は危険牌を避けて配置する。
//   → 実際に1局回して、想定ターン・想定役満で和了できるかを検証してから採用する。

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
import type { Template } from './templates';

/** 親の14枚目（ターン0）の山位置。ここが天和の和了牌になり得る */
export const DEALER_EXTRA_SLOT = 52;
/** 最大ターン数（52+83=135 が山の最後） */
export const MAX_TURN = 83;

export interface Plan {
  /** 山（先頭から順に引かれる牌の種類、136要素） */
  wall: number[];
  /** プレイヤーの座席 */
  player: number;
  /** 和了が起こるターン */
  winTurn: number;
  win: 'ron' | 'tsumo';
  multiplier: number;
  templateId: string;
}

export interface SimWin {
  turn: number;
  win: 'ron' | 'tsumo';
  multiplier: number;
  yaku: string[];
}

export type SimResult = { ok: true; win: SimWin } | { ok: false; reason: string };

function judge(
  counts: number[],
  winTile: number,
  tsumo: boolean,
  tenhou = false,
  chiihou = false,
): WinResult {
  return evaluateWin({ closed: counts, winTile, tsumo, tenhou, chiihou });
}

function findExcess(hand: readonly number[], target: readonly number[]): number {
  for (let k = 0; k < KIND_COUNT; k++) {
    if (hand[k] > target[k]) return k;
  }
  return -1;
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

/**
 * 山を実際に1局回して、プレイヤーが和了する最初のタイミングを返す。
 *   - プレイヤーは手牌が target（R）より余分な牌を切る
 *   - AIはツモ切り。AIの捨て牌でプレイヤーがロンできるなら、そこで和了
 */
export function simulate(wall: readonly number[], player: number, target: readonly number[]): SimResult {
  // 各座席13枚から始め、ターン0で親が山[52]を引く（ここで14枚になる）
  const hands = [0, 1, 2, 3].map(() => new Array<number>(KIND_COUNT).fill(0));
  for (let s = 0; s < 4; s++) {
    for (let j = 0; j < 13; j++) hands[s][wall[4 * j + s]]++;
  }

  for (let t = 0; t <= MAX_TURN; t++) {
    const seat = t % 4;
    const drawn = wall[DEALER_EXTRA_SLOT + t];
    hands[seat][drawn]++;

    if (seat === player) {
      const isTenhou = t === 0 && player === 0;
      const isChiihou = t === player && player !== 0;
      const r = judge(hands[player], drawn, true, isTenhou, isChiihou);
      if (r.isWin) {
        return {
          ok: true,
          win: { turn: t, win: 'tsumo', multiplier: r.multiplier, yaku: r.yakuman.map((h) => h.name) },
        };
      }
      const d = findExcess(hands[player], target);
      if (d < 0) return { ok: false, reason: `no excess tile to discard at turn ${t}` };
      hands[player][d]--;
    } else {
      // AIのツモ切り。プレイヤーは今13枚なので、この牌でロンできるか確認する
      const cand = hands[player].slice();
      cand[drawn]++;
      const r = judge(cand, drawn, false);
      if (r.isWin) {
        return {
          ok: true,
          win: { turn: t, win: 'ron', multiplier: r.multiplier, yaku: r.yakuman.map((h) => h.name) },
        };
      }
      hands[seat][drawn]--;
    }
  }
  return { ok: false, reason: `no win within ${MAX_TURN} turns` };
}

function drawTurns(player: number): number[] {
  const out: number[] = [];
  for (let t = 1; t <= MAX_TURN; t++) if (t % 4 === player) out.push(t);
  return out;
}

/** テンプレートから山を組む。検証に通るまで再試行する */
export function planWall(template: Template, rng: Rng, maxAttempts = 300): Plan {
  for (let a = 0; a < maxAttempts; a++) {
    const plan = tryPlan(template, rng);
    if (plan) return plan;
  }
  throw new Error(`failed to plan a wall for template ${template.id}`);
}

function tryPlan(tpl: Template, rng: Rng): Plan | null {
  const handKinds = expandCounts(parseHand(tpl.hand));
  if (handKinds.length !== 14) throw new Error(`template ${tpl.id} must have 14 tiles`);
  const wt = kindOf(tpl.winTile);
  const wi = handKinds.indexOf(wt);
  if (wi < 0) throw new Error(`winTile ${tpl.winTile} not in hand of ${tpl.id}`);

  // R: 和了直前までに手牌が揃っているべき13枚（和了牌を除いた完成形）
  const R = handKinds.slice(0, wi).concat(handKinds.slice(wi + 1));
  shuffle(R, rng);
  const Rc = new Array<number>(KIND_COUNT).fill(0);
  for (const k of R) Rc[k]++;

  const player = tpl.special === 'chiihou' ? 1 : 0;
  // 天和・地和は配牌のまま上がるので、R を全部配牌に入れる（L=0）
  const L = tpl.special ? 0 : randInt(rng, 0, 13); // L: ツモでR牌を引く回数
  const m = 13 - L; // 配牌に入っているR牌の数

  const T = drawTurns(player);
  let winTurn: number;
  if (tpl.special === 'tenhou') {
    winTurn = 0;
  } else if (tpl.win === 'tsumo') {
    winTurn = T[L];
  } else {
    // ロン: 自分が最後に切ったターンの次（AIのツモ切りで和了牌が出てくる）
    const lastDiscardTurn = L > 0 ? T[L - 1] : player === 0 ? 0 : player;
    winTurn = lastDiscardTurn + 1;
  }
  const wtSlot = DEALER_EXTRA_SLOT + winTurn;

  // 計画して置く牌（R と和了牌）
  const planned = new Map<number, number>();
  const initSlots: number[] = [];
  for (let j = 0; j < 13; j++) initSlots.push(4 * j + player);
  shuffle(initSlots, rng);
  for (let i = 0; i < m; i++) planned.set(initSlots[i], R[i]);
  for (let i = 0; i < L; i++) planned.set(DEALER_EXTRA_SLOT + T[i], R[m + i]);
  if (planned.has(wtSlot)) return null;
  planned.set(wtSlot, wt);

  // 危険牌: 今の R に1枚足すと和了形になる牌（ロン/ツモどちらでも）
  const danger = new Array<boolean>(KIND_COUNT).fill(false);
  for (let k = 0; k < KIND_COUNT; k++) {
    if (Rc[k] >= COPIES_PER_KIND) continue;
    const c = Rc.slice();
    c[k]++;
    danger[k] = judge(c, k, false).isWin || judge(c, k, true).isWin;
  }

  // 残りの牌（山全体から計画分を除いたもの）
  const pool = fullCounts();
  for (const k of handKinds) pool[k]--;
  const safe: number[] = [];
  const dang: number[] = [];
  for (let k = 0; k < KIND_COUNT; k++) {
    for (let c = 0; c < pool[k]; c++) (danger[k] ? dang : safe).push(k);
  }
  shuffle(safe, rng);
  shuffle(dang, rng);

  // 「危険牌を置けない」スロット: 和了前にAIが引く牌、親の14枚目（計画外のもの）
  const forced: number[] = [];
  if (!planned.has(DEALER_EXTRA_SLOT)) forced.push(DEALER_EXTRA_SLOT);
  for (let t = 1; t < winTurn; t++) {
    const s = DEALER_EXTRA_SLOT + t;
    if (!planned.has(s)) forced.push(s);
  }
  const forcedSet = new Set(forced);

  // 余り牌を置けるスロット: 配牌の計画外の枠（プレイヤーの余り牌）と、それ以外の自由枠
  const junkInitial = initSlots.slice(m);
  const junkSet = new Set(junkInitial);
  const free: number[] = [];
  for (let s = 0; s < WALL_SIZE; s++) {
    if (planned.has(s) || forcedSet.has(s) || junkSet.has(s)) continue;
    free.push(s);
  }

  if (safe.length < forced.length) return null;

  const wall = new Array<number>(WALL_SIZE).fill(-1);
  for (const [s, k] of planned) wall[s] = k;
  for (let i = 0; i < forced.length; i++) wall[forced[i]] = safe[i];

  // プレイヤーの余り牌（junkInitial）には安全牌を優先して置く。
  // 危険牌を配牌に入れると、途中で誤って和了形になることがあるため。
  const rest = [...safe.slice(forced.length), ...dang];
  const slotsLeft = [...junkInitial, ...free];
  if (slotsLeft.length !== rest.length) {
    throw new Error(`slot accounting mismatch for ${tpl.id}: ${slotsLeft.length} vs ${rest.length}`);
  }
  for (let i = 0; i < rest.length; i++) wall[slotsLeft[i]] = rest[i];

  // 検証: 実際に1局回して、想定どおりのターン・和了方法・倍率になるか
  const sim = simulate(wall, player, Rc);
  if (!sim.ok) return null;
  if (sim.win.turn !== winTurn || sim.win.win !== tpl.win || sim.win.multiplier !== tpl.multiplier) {
    return null;
  }

  return {
    wall,
    player,
    winTurn,
    win: tpl.win,
    multiplier: tpl.multiplier,
    templateId: tpl.id,
  };
}
