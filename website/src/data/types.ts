/** Creator-side development status of a region or level (never player progress). */
export type DevStatus = 'developed' | 'comingSoon' | 'planned';

/** A point or rectangle in world-map image pixels (the map art is MAP_WIDTH × MAP_HEIGHT). */
export interface Point { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }

export interface Region {
  /** Where the name stands on the 3D land (centre), in front of the region. */
  place: Point;
  id: string;
  number: number;
  name: string;
  firstLevel: number;
  lastLevel: number;
  /** Development status as set by the creator. */
  status: DevStatus;
  /** Visual identity, from the design brief. */
  identity: string[];
  summary: string;
  /** Accent colour for this region's UI. */
  accent: string;
  /** Where the region's label sits on the map art. */
  label: Rect;
  /** Area the map zooms to when the region is selected. */
  focus: Rect;
  /** Region illustration (public/, relative path). */
  image: string;
}

/** A field that may not be designed yet. `undefined` means "Not designed yet". */
export type Maybe<T> = T | undefined;

export interface Level {
  number: number;
  regionId: string;
  /** Creator-side status: has this level been built in the game? */
  developed: boolean;
  name: Maybe<string>;
  description: Maybe<string>;
  objective: Maybe<string>;
  puzzleCategory: Maybe<string>;
  abilities: Maybe<string[]>;
  collectibles: Maybe<string[]>;
  rewards: Maybe<string[]>;
  /** Marker position on the map art. */
  pos: Point;
}
