import type { Tier } from '../../characters/CharacterData';
import { TIER_LABEL } from '../../characters/CharacterData';
import { CrownIcon, DiamondIcon, LeafIcon, StarIcon, CompassIcon } from '../navigation/icons';

const ICON: Record<Tier, (p: { className?: string }) => React.ReactElement> = {
  ultra: CrownIcon, powerful: StarIcon, moderate: DiamondIcon, basic: LeafIcon, story: CompassIcon,
};

export function TierBadge({ tier, small }: { tier: Tier; small?: boolean }) {
  const Icon = ICON[tier];
  return <span className={`tier tier-${tier}${small ? ' small' : ''}`}><Icon />{TIER_LABEL[tier]}</span>;
}

export const RUBY_ICON = 'ui/skills/ruby.png';
export function Ruby({ n, size = 18 }: { n?: number | string; size?: number }) {
  return (
    <span className="ruby">
      <img src={RUBY_ICON} alt="" width={size} height={size} />
      {n !== undefined && <span>{n}</span>}
    </span>
  );
}
