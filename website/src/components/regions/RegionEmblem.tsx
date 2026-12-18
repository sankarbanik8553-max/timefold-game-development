import type { Region } from '../../data/types';
import { emblemSrc } from '../../data/ui';

/** Painted round emblem for a region, with its chapter number on a small gold badge. */
export function RegionEmblem({ region, size = 36 }: { region: Region; size?: number }) {
  return (
    <span className="emblem" style={{ width: size, height: size, ['--accent' as string]: region.accent }} aria-hidden="true">
      <img src={emblemSrc(region.id)} alt="" width={size} height={size} draggable={false} />
      <span className="emblem-num">{region.number}</span>
    </span>
  );
}
