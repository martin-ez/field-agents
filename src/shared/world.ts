export const TILE = 2;
export const DURATION = 720;
export const TAG_REACH = 3;
export const WHISPER = 60;
export const STRIKES = 3;
export const HEAD_START = 4;
export const MAX_SAY = 160;
export const MAX_NOTE = 600;

export type RoomId = 'hall' | 'dance' | 'bar' | 'lounge' | 'library' | 'study' | 'kitchen' | 'closet' | 'server';
export type Point = { x: number; z: number };

export const ROOMS: Record<RoomId, { name: string; char: string; weight: number; color: number }> = {
  hall: { name: 'main hall', char: 'H', weight: 10, color: 0xf2e3cf },
  dance: { name: 'dance floor', char: 'D', weight: 9, color: 0xb9a7e8 },
  bar: { name: 'bar', char: 'B', weight: 7, color: 0xf0a08a },
  lounge: { name: 'lounge', char: 'O', weight: 6, color: 0x9fd3c0 },
  library: { name: 'library', char: 'L', weight: 4, color: 0xd9b17c },
  study: { name: 'study', char: 'S', weight: 3, color: 0x9bb8d9 },
  kitchen: { name: 'kitchen', char: 'K', weight: 3, color: 0xdfe6ea },
  closet: { name: 'broom closet', char: 'C', weight: 0, color: 0x8d8478 },
  server: { name: 'server room', char: 'V', weight: 0, color: 0x6f8f9c },
};
export const ROOM_IDS = Object.keys(ROOMS) as RoomId[];
export const HIDEOUTS: RoomId[] = ['closet', 'server'];

const PLAN = [
  'LLLLL.SSSS.KKKK..',
  'LLLLLLSSSS.KKKK..',
  'LLLLLL.SSCCKKKK..',
  'LLLHHHHHHCCBBBB..',
  '..HHHHHHHHBBBBBB.',
  'VVHHHHHHHHBBBBBB.',
  'VVHHHHHHHHBBBBBB.',
  'OOOHHHHHHHHBBBB..',
  'OOOOOHHDDDDDDD...',
  'OOOOOODDDDDDDDD..',
  'OOOOOODDDDDDDDD..',
  '.OOOO.DDDDDDDDD..',
  '......DDDDDDD....',
];
export const COLS = PLAN[0].length;
export const ROWS = PLAN.length;

const byChar = new Map(ROOM_IDS.map((id) => [ROOMS[id].char, id]));
export const roomAtTile = (c: number, r: number): RoomId | null => byChar.get(PLAN[r]?.[c] ?? '.') ?? null;
export const tileOf = (p: Point): [number, number] => [Math.floor(p.x / TILE), Math.floor(p.z / TILE)];
export const roomAt = (p: Point) => roomAtTile(...tileOf(p));
export const center = (c: number, r: number): Point => ({ x: (c + 0.5) * TILE, z: (r + 0.5) * TILE });

const LINKS: [RoomId, RoomId][] = [
  ['library', 'hall'], ['study', 'hall'], ['library', 'study'], ['study', 'closet'], ['kitchen', 'bar'], ['bar', 'hall'],
  ['bar', 'dance'], ['hall', 'dance'], ['hall', 'lounge'], ['lounge', 'dance'], ['server', 'hall'],
];

export const ADJ = Object.fromEntries(
  ROOM_IDS.map((id) => [id, LINKS.filter((l) => l.includes(id)).map((l) => (l[0] === id ? l[1] : l[0]))]),
) as Record<RoomId, RoomId[]>;

const key = (c1: number, r1: number, c2: number, r2: number) => [[c1, r1].join(), [c2, r2].join()].sort().join('|');

export type Edge = { c: number; r: number; dc: number; dr: number };
const edgesBetween = (a: RoomId, b: RoomId): Edge[] => {
  const found: Edge[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      for (const [dc, dr] of [[1, 0], [0, 1]]) {
        const [p, q] = [roomAtTile(c, r), roomAtTile(c + dc, r + dr)];
        if ((p === a && q === b) || (p === b && q === a)) found.push({ c, r, dc, dr });
      }
  return found;
};

const doors = new Set<string>();
for (const [a, b] of LINKS) {
  const edges = edgesBetween(a, b);
  if (!edges.length) throw new Error(`${a} and ${b} do not touch`);
  const e = edges[Math.floor(edges.length / 2)];
  doors.add(key(e.c, e.r, e.c + e.dc, e.r + e.dr));
}

export const isDoor = (c1: number, r1: number, c2: number, r2: number) => doors.has(key(c1, r1, c2, r2));
export const passable = (c1: number, r1: number, c2: number, r2: number) => {
  const [a, b] = [roomAtTile(c1, r1), roomAtTile(c2, r2)];
  return a !== null && b !== null && (a === b || isDoor(c1, r1, c2, r2));
};

const nearDoor = (c: number, r: number) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => isDoor(c, r, c + dc, r + dr));

export const CIRCLES = Object.fromEntries(
  ROOM_IDS.map((id) => {
    const picked: Point[] = [];
    if (!HIDEOUTS.includes(id))
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          if (roomAtTile(c, r) !== id || nearDoor(c, r)) continue;
          const p = center(c, r);
          if (picked.every((q) => Math.hypot(p.x - q.x, p.z - q.z) >= 3.9)) picked.push(p);
        }
    return [id, picked];
  }),
) as Record<RoomId, Point[]>;

export const SLOTS = 5;
export const slotPoint = (room: RoomId, circle: number, slot: number): Point => {
  const c = CIRCLES[room][circle];
  const a = (slot / SLOTS) * Math.PI * 2 + circle;
  return { x: c.x + Math.cos(a) * 0.85, z: c.z + Math.sin(a) * 0.85 };
};

export function findPath(from: Point, to: Point): Point[] {
  const [sc, sr] = tileOf(from);
  const [ec, er] = tileOf(to);
  if (roomAtTile(ec, er) === null) return [];
  const prev = new Map<string, [number, number] | null>([[`${sc},${sr}`, null]]);
  const queue: [number, number][] = [[sc, sr]];
  while (queue.length) {
    const [c, r] = queue.shift()!;
    if (c === ec && r === er) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [nc, nr] = [c + dc, r + dr];
      if (prev.has(`${nc},${nr}`)) continue;
      const room = roomAtTile(c, r);
      const ok = dc && dr
        ? [[nc, nr], [nc, r], [c, nr]].every(([a, b]) => roomAtTile(a, b) === room)
        : passable(c, r, nc, nr);
      if (!ok) continue;
      prev.set(`${nc},${nr}`, [c, r]);
      queue.push([nc, nr]);
    }
  }
  if (!prev.has(`${ec},${er}`)) return [];
  const tiles: Point[] = [];
  let at: [number, number] | null = prev.get(`${ec},${er}`) ?? null;
  while (at && !(at[0] === sc && at[1] === sr)) {
    tiles.unshift(center(...at));
    at = prev.get(at.join()) ?? null;
  }
  return [...tiles, to];
}

export const TRAITS = {
  mask: { fox: 'wearing a fox mask', owl: 'wearing an owl mask', moon: 'wearing a moon mask', stag: 'wearing a stag mask' },
  colour: { red: 'dressed in red', blue: 'dressed in blue', green: 'dressed in green', white: 'dressed in white' },
  cut: { gown: 'in a long gown', tails: 'in a tailcoat', cape: 'in a cape', jacket: 'in a short jacket' },
  head: { tophat: 'in a top hat', feather: 'with a tall feather', bun: 'with their hair in a bun', bare: 'with nothing on their head' },
  item: { cane: 'carrying a cane', fan: 'carrying a fan', rose: 'carrying a rose', glass: 'holding a glass' },
} as const;
export type Trait = keyof typeof TRAITS;
export const TRAIT_IDS = Object.keys(TRAITS) as Trait[];
export type Look = Record<Trait, string>;
export const phrase = (trait: Trait, value: string) => (TRAITS[trait] as Record<string, string>)[value];
export const describe = (look: Look) => TRAIT_IDS.map((t) => phrase(t, look[t])).join(', ');

export type Stop = { at: number; room: RoomId; circle: number; slot: number };
export type PublicGuest = { id: string; look: Look; stops: Stop[] };

export const partyTime = (t: number) => {
  const minutes = 21 * 60 + Math.floor(Math.max(0, t) / 6);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};
