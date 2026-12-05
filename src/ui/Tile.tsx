import type { ReactNode } from 'react';
import { isHonor } from '../engine/tiles';

const HONOR_CHARS = ['東', '南', '西', '北', '白', '發', '中'];
const SUIT_CHARS = ['萬', '筒', '索'];
const SUIT_CLASS = ['m', 'p', 's'];

export type TileSize = 'lg' | 'md' | 'sm';

interface TileProps {
  /** 牌の種類（省略すると裏向き） */
  kind?: number;
  size?: TileSize;
  onClick?: () => void;
  /** デバッグ表示: 目標形に対して余分な牌 */
  hint?: boolean;
  /** 直前に切られた牌 */
  fresh?: boolean;
}

export function Tile({ kind, size = 'md', onClick, hint, fresh }: TileProps) {
  const classes = ['tile', `tile-${size}`];
  if (onClick) classes.push('tile-click');
  if (hint) classes.push('tile-hint');
  if (fresh) classes.push('tile-fresh');
  if (kind === undefined) classes.push('tile-back');
  const className = classes.join(' ');

  if (kind === undefined) return <div className={className} aria-hidden="true" />;

  let face: ReactNode;
  if (isHonor(kind)) {
    const ch = HONOR_CHARS[kind - 27];
    face = <span className={`honor honor-${kind - 27}`}>{ch}</span>;
  } else {
    const n = (kind % 9) + 1;
    const suit = Math.floor(kind / 9);
    face = (
      <>
        <span className={`num num-${SUIT_CLASS[suit]}`}>{n}</span>
        <span className="suit-label">{SUIT_CHARS[suit]}</span>
      </>
    );
  }

  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {face}
      </button>
    );
  }
  return <div className={className}>{face}</div>;
}
