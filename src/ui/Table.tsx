import { expandCounts } from '../engine/tiles';
import type { RoundState } from '../game/round';
import { Tile, type TileSize } from './Tile';

/** プレイヤーからの相対位置（0=自分, 1=下家, 2=対面, 3=上家）→ 座席 */
export function seatAt(round: RoundState, rel: number): number {
  return (round.player + rel) % 4;
}

const REL_NAMES = ['あなた', '下家', '対面', '上家'];
const WIND_CHARS = ['東', '南', '西', '北'];
export const REL_AREA = ['bottom', 'right', 'top', 'left'] as const;

interface SeatAreaProps {
  round: RoundState;
  rel: number;
  scores: number[];
}

/** 自分以外の座席（捨て牌と手牌の裏/開示）。自分は捨て牌だけ表示する */
export function SeatArea({ round, rel, scores }: SeatAreaProps) {
  const seat = seatAt(round, rel);
  const isOpen = round.phase === 'ended';
  const discards = round.discards[seat];
  const handCount = round.hands[seat].reduce((a, b) => a + b, 0);
  const size: TileSize = rel === 0 ? 'md' : 'sm';
  const last = discards.length - 1;
  const active = round.seat === seat && round.phase !== 'ended';

  return (
    <section className={`seat seat-${REL_AREA[rel]} ${active ? 'seat-active' : ''}`}>
      <header className="seat-head">
        <span className="seat-wind">{WIND_CHARS[seat]}</span>
        <span className="seat-name">{REL_NAMES[rel]}</span>
        {seat === 0 && <span className="dealer-badge">親</span>}
        <span className="seat-score">{scores[seat].toLocaleString()}</span>
      </header>

      {rel !== 0 && (
        <div className="opp-hand">
          {isOpen
            ? expandCounts(round.hands[seat]).map((k, i) => <Tile key={i} kind={k} size="sm" />)
            : Array.from({ length: handCount }, (_, i) => <Tile key={i} size="sm" />)}
        </div>
      )}

      <div className={`discards discards-${size}`}>
        {discards.map((k, i) => (
          <Tile key={i} kind={k} size={size} fresh={i === last && round.seat === seat && round.phase !== 'ended'} />
        ))}
      </div>
    </section>
  );
}
