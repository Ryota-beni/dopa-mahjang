import { expandCounts } from '../engine/tiles';
import type { RoundState } from '../game/round';
import { Tile } from './Tile';

/** プレイヤーからの相対位置（0=自分, 1=下家, 2=対面, 3=上家）→ 座席 */
export function seatAt(round: RoundState, rel: number): number {
  return (round.player + rel) % 4;
}

const REL_NAMES = ['あなた', '下家', '対面', '上家'];
const WIND_CHARS = ['東', '南', '西', '北'];

/** 名札（風の丸＋名前＋点数）。親なら「親」 */
export function NamePlate({
  round,
  rel,
  scores,
}: {
  round: RoundState;
  rel: number;
  scores: number[];
}) {
  const seat = seatAt(round, rel);
  const active = round.seat === seat && round.phase !== 'ended';
  return (
    <div className={`seat-head ${active ? 'seat-active' : ''}`}>
      <span className="seat-wind">{WIND_CHARS[seat]}</span>
      <span className="seat-name">{REL_NAMES[rel]}</span>
      {seat === 0 && <span className="dealer-badge">親</span>}
      <span className="seat-score">{scores[seat].toLocaleString()}</span>
    </div>
  );
}

/** 和了の瞬間だけ、和了者の手牌の中央に出す「ツモ！／ロン！」と和了牌 */
export function CallBadge({ call }: { call: { label: string; tile: number | null } }) {
  return (
    <div className="call-badge">
      <div className="call-bubble">
        <span className="call-label">{call.label}</span>
        {call.tile !== null && <Tile kind={call.tile} size="lg" />}
      </div>
    </div>
  );
}

/** 相手の手牌（裏向きのラック）。終局時は開示する */
export function OpponentRack({
  round,
  rel,
  vertical,
}: {
  round: RoundState;
  rel: number;
  vertical: boolean;
}) {
  const seat = seatAt(round, rel);
  const open = round.phase === 'ended';
  const count = round.hands[seat].reduce((a, b) => a + b, 0);
  const cls = `rack ${vertical ? 'rack-v' : 'rack-h'}`;
  return (
    <div className={cls}>
      {open
        ? expandCounts(round.hands[seat]).map((k, i) => <Tile key={i} kind={k} size="sm" />)
        : Array.from({ length: count }, (_, i) => <Tile key={i} size="sm" />)}
    </div>
  );
}

/** 捨て牌（6枚ずつ並べる）。直前の捨て牌は強調する */
export function Discards({ round, rel }: { round: RoundState; rel: number }) {
  const seat = seatAt(round, rel);
  const discards = round.discards[seat];
  const last = discards.length - 1;
  const lit = round.seat === seat && round.phase !== 'ended';
  return (
    <div className="discards">
      {discards.map((k, i) => (
        <Tile key={i} kind={k} size="md" fresh={lit && i === last} />
      ))}
    </div>
  );
}

/** 中央の風牌チップ（各座席の風。親の風は金色） */
export function WindChips({ round }: { round: RoundState }) {
  const chip = (rel: number, pos: string) => {
    const seat = seatAt(round, rel);
    return (
      <span key={pos} className={`cp cp-${pos} ${seat === 0 ? 'cp-dealer' : ''}`}>
        {WIND_CHARS[seat]}
      </span>
    );
  };
  return <>{[chip(2, 'top'), chip(3, 'left'), chip(1, 'right'), chip(0, 'bottom')]}</>;
}
