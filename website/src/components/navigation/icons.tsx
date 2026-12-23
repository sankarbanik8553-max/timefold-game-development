/** Small line icons (original, drawn for this site). */
type P = { className?: string };
const svg = (children: React.ReactNode, className?: string) => (
  <svg className={className} viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const MapIcon = ({ className }: P) => svg(<><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></>, className);
export const BookIcon = ({ className }: P) => svg(<><path d="M4 5a2 2 0 012-2h5v17H6a2 2 0 00-2 2z" /><path d="M20 5a2 2 0 00-2-2h-5v17h5a2 2 0 012 2z" /></>, className);
export const PeopleIcon = ({ className }: P) => svg(<><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.2c2.8.3 5 2.6 5 5.8" /></>, className);
export const ChartIcon = ({ className }: P) => svg(<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>, className);
export const ScrollIcon = ({ className }: P) => svg(<><path d="M6 3h11a3 3 0 013 3v1h-4" /><path d="M16 7v11a3 3 0 01-3 3H6a3 3 0 01-3-3v-1h10" /><path d="M6 3a3 3 0 00-3 3v11M9 8h4M9 12h4" /></>, className);
export const ArchiveIcon = ({ className }: P) => svg(<><path d="M12 2l9 5-9 5-9-5z" /><path d="M3 12l9 5 9-5M3 17l9 5 9-5" /></>, className);
export const GearIcon = ({ className }: P) => svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></>, className);
export const LockIcon = ({ className }: P) => svg(<><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>, className);
export const CheckIcon = ({ className }: P) => svg(<path d="M5 12.5l4.5 4.5L19 7.5" />, className);
export const SoundOnIcon = ({ className }: P) => svg(<><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" /></>, className);
export const SoundOffIcon = ({ className }: P) => svg(<><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M17 9l5 6M22 9l-5 6" /></>, className);
export const ExpandIcon = ({ className }: P) => svg(<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />, className);
export const ShrinkIcon = ({ className }: P) => svg(<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />, className);
export const BackIcon = ({ className }: P) => svg(<path d="M15 5l-7 7 7 7" />, className);
export const CompassIcon = ({ className }: P) => svg(<><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>, className);
export const NextIcon = ({ className }: P) => svg(<path d="M9 5l7 7-7 7" />, className);
export const CrownIcon = ({ className }: P) => svg(<><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" /></>, className);
export const StarIcon = ({ className }: P) => svg(<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z" />, className);
export const DiamondIcon = ({ className }: P) => svg(<><path d="M12 3l8 9-8 9-8-9z" /><path d="M12 7.5l4 4.5-4 4.5-4-4.5z" /></>, className);
export const LeafIcon = ({ className }: P) => svg(<><path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" /><path d="M5 19c4-5 7-7 11-9" /></>, className);
export const PlayIcon = ({ className }: P) => svg(<path d="M8 5v14l11-7z" />, className);
export const CubeIcon = ({ className }: P) => svg(<><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M3 7l9 5 9-5M12 12v10" /></>, className);
export const CloseIcon = ({ className }: P) => svg(<><path d="M6 6l12 12M18 6L6 18" /></>, className);
export const MenuIcon = ({ className }: P) => svg(<><path d="M4 7h16M4 12h16M4 17h16" /></>, className);

/** Painted menu icons (ElevenLabs art, public/ui/menu). Decorative: the button around them carries the name. */
export type ArtName = 'map' | 'chapters' | 'party' | 'settings' | 'sound-on' | 'sound-off' | 'fullscreen' | 'shard' | 'discoveries' | `badge-${string}`
  | 'missions' | 'star' | 'rank' | 'rank-top' | `star-${string}`;
export const ArtIcon = ({ name, size = 26, className }: { name: ArtName; size?: number; className?: string }) => (
  <img className={`art-icon${className ? ` ${className}` : ''}`} src={`ui/menu/${name}.webp`} alt="" width={size} height={size} draggable={false} />
);
