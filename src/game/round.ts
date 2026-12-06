// 1局の進行（1手ずつ）。プレイヤーの打牌・ロン/見逃しを受け取り、AIは自動で打つ。
// 和了判定はすべて役満判定（engine/yakuman）に任せる。想定どおりかどうかはここでは判定しない。

import { beforeFirstDraw, chooseDiscard, DEALER_EXTRA_SLOT, MAX_TURN, type Plan } from '../engine/deal';
import { evaluateWin } from '../engine/yakuman';
import { KIND_COUNT } from '../engine/tiles';

export interface Ended {
  /** 流局（山切れ） */
  draw: boolean;
  winner: number | null;
  /** ロンの場合、放銃した座席 */
  from: number | null;
  win: 'ron' | 'tsumo' | null;
  multiplier: number;
  yaku: string[];
}

export interface RoundState {
  plan: Plan;
  player: number;
  /** 現在のターン番号（0 から） */
  turn: number;
  /** 現在のターンの座席 */
  seat: number;
  /** 各座席の手牌（34種カウント） */
  hands: number[][];
  /** 各座席の捨て牌（捨てた順） */
  discards: number[][];
  /** いま引いた牌（表示用） */
  drawn: number | null;
  /** discard: プレイヤーの打牌待ち / ronChoice: 放銃牌にロンできる / ended: 終局 */
  /** discard: プレイヤーの打牌待ち / aiDiscard: AIの打牌待ち（aiStepで進める） / ronChoice: 放銃牌にロンできる / ended: 終局 */
  /** draw: 手番の座席が引く直前（1テンポ置いてから引く） / discard: プレイヤーの打牌待ち / aiDiscard: AIの打牌待ち / ronChoice: 放銃牌にロンできる / ended: 終局 */
  phase: 'draw' | 'discard' | 'aiDiscard' | 'ronChoice' | 'ended';
  ronCandidates: number[];
  pendingDiscard: number | null;
  pendingFrom: number | null;
  ended: Ended | null;
}

const clone = (s: RoundState): RoundState => structuredClone(s);

export function createRound(plan: Plan): RoundState {
  const hands = [0, 1, 2, 3].map(() => new Array<number>(KIND_COUNT).fill(0));
  for (let s = 0; s < 4; s++) {
    for (let j = 0; j < 13; j++) hands[s][plan.wall[4 * j + s]]++;
  }
  const st: RoundState = {
    plan,
    player: plan.player,
    turn: 0,
    seat: 0,
    hands,
    discards: [[], [], [], []],
    drawn: null,
    phase: 'draw',
    ronCandidates: [],
    pendingDiscard: null,
    pendingFrom: null,
    ended: null,
  };
  return beginTurn(st);
}

/** プレイヤーが牌を切る */
export function discardTile(state: RoundState, kind: number): RoundState {
  if (state.phase !== 'discard') throw new Error('not discard phase');
  const st = clone(state);
  if (st.hands[st.player][kind] < 1) throw new Error('tile not in hand');
  st.hands[st.player][kind]--;
  st.discards[st.player].push(kind);
  if (!afterDiscard(st, st.player, kind)) {
    st.turn++;
    return beginTurn(st);
  }
  return st;
}

/** 放銃牌にロンする */
export function ron(state: RoundState): RoundState {
  const d = state.pendingDiscard;
  const from = state.pendingFrom;
  if (state.phase !== 'ronChoice' || d === null || from === null) throw new Error('no ron choice');
  const st = clone(state);
  endByRon(st, st.player, from, d);
  return st;
}

/** ロンせず見逃す（ほかにロンできる座席があれば、そちらが和了する） */
export function passRon(state: RoundState): RoundState {
  const d = state.pendingDiscard;
  const from = state.pendingFrom;
  if (state.phase !== 'ronChoice' || d === null || from === null) throw new Error('no ron choice');
  const st = clone(state);
  const rest = st.ronCandidates.filter((y) => y !== st.player);
  if (rest.length > 0) {
    endByRon(st, rest[0], from, d);
    return st;
  }
  st.ronCandidates = [];
  st.pendingDiscard = null;
  st.pendingFrom = null;
  st.phase = 'discard';
  st.turn++;
  return beginTurn(st);
}

/**
 * 次の手番に進める。ツモ・打牌の直後にすぐ引かず、1テンポ置けるように「draw」で止める
 * （引くのは drawStep）。山が尽きたら流局。
 */
function beginTurn(st: RoundState): RoundState {
  if (st.turn > MAX_TURN) {
    st.phase = 'ended';
    st.ended = { draw: true, winner: null, from: null, win: null, multiplier: 0, yaku: [] };
    return st;
  }
  st.seat = st.turn % 4;
  st.drawn = null;
  st.phase = 'draw';
  return st;
}

/** 手番の座席が牌を引く（ツモ和了ならここで終局）。プレイヤーは打牌待ち、AIは打牌待ちへ */
export function drawStep(state: RoundState): RoundState {
  if (state.phase !== 'draw') throw new Error('not draw phase');
  const st = clone(state);
  const seat = st.seat;
  const drawn = st.plan.wall[DEALER_EXTRA_SLOT + st.turn];
  st.drawn = drawn;
  st.hands[seat][drawn]++;

  const own = evaluateWin({
    closed: st.hands[seat],
    winTile: drawn,
    tsumo: true,
    tenhou: st.turn === 0 && seat === 0,
    chiihou: st.turn === seat && seat !== 0,
  });
  if (own.isWin) {
    st.phase = 'ended';
    st.ended = {
      draw: false,
      winner: seat,
      from: null,
      win: 'tsumo',
      multiplier: own.multiplier,
      yaku: own.yakuman.map((h) => h.name),
    };
    return st;
  }
  st.phase = seat === st.player ? 'discard' : 'aiDiscard';
  return st;
}

/** AIの打牌（1手分）。計画どおりの目標形に従って切る。想定外なら引いた牌を切る */
export function aiStep(state: RoundState): RoundState {
  if (state.phase !== 'aiDiscard') throw new Error('not AI discard phase');
  const st = clone(state);
  const seat = st.seat;
  const drawn = st.drawn ?? -1;
  let d = chooseDiscard(st.hands[seat], st.plan.seats[seat].target, drawn);
  if (d < 0) d = drawn;
  st.hands[seat][d]--;
  st.discards[seat].push(d);
  if (afterDiscard(st, seat, d)) return st;
  st.turn++;
  return beginTurn(st);
}

/**
 * 捨て牌 d（座席 from が切った）にロンできる座席を調べる。
 * プレイヤーがロンできるなら選択待ち（true を返す）。AIだけなら即ロン和了（true）。
 * 誰もロンできなければ false（次のターンへ）。
 */
function afterDiscard(st: RoundState, from: number, d: number): boolean {
  const cands: number[] = [];
  for (let k = 1; k <= 3; k++) {
    const y = (from + k) % 4;
    const cand = st.hands[y].slice();
    cand[d]++;
    if (evaluateWin({ closed: cand, winTile: d, tsumo: false, renhou: beforeFirstDraw(y, st.turn) }).isWin) cands.push(y);
  }
  if (cands.length === 0) return false;
  if (cands.includes(st.player)) {
    st.phase = 'ronChoice';
    st.ronCandidates = cands;
    st.pendingDiscard = d;
    st.pendingFrom = from;
    return true;
  }
  endByRon(st, cands[0], from, d);
  return true;
}

function endByRon(st: RoundState, winner: number, from: number, d: number): void {
  const cand = st.hands[winner].slice();
  cand[d]++;
  const r = evaluateWin({ closed: cand, winTile: d, tsumo: false, renhou: beforeFirstDraw(winner, st.turn) });
  st.phase = 'ended';
  st.ended = {
    draw: false,
    winner,
    from,
    win: 'ron',
    multiplier: r.multiplier,
    yaku: r.yakuman.map((h) => h.name),
  };
  st.ronCandidates = [];
  st.pendingDiscard = null;
  st.pendingFrom = null;
}
