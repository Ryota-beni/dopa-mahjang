import type { ReactNode } from 'react';
import { TileFace } from './TileFace';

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

  const face: ReactNode = <TileFace kind={kind} />;

  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {face}
      </button>
    );
  }
  return <div className={className}>{face}</div>;
}
