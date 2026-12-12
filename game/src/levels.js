// levels.js — the five labyrinths. Each is bigger, darker and trickier:
// more oil to find, and from level 3 a brass key guards a locked gate.

export const LEVELS = [
  {
    name: 'Ember Court',
    cols: 15, rows: 11,
    oilFlasks: 2, hasKey: false,
    lanternCells: 2.9, parSeconds: 45,
    blurb: 'Learn the lantern. Find the golden gate.',
  },
  {
    name: 'Twilight Hedges',
    cols: 19, rows: 13,
    oilFlasks: 3, hasKey: false,
    lanternCells: 2.7, parSeconds: 70,
    blurb: 'Longer corridors, shorter light.',
  },
  {
    name: 'The Brass Key',
    cols: 23, rows: 15,
    oilFlasks: 3, hasKey: true,
    lanternCells: 2.6, parSeconds: 105,
    blurb: 'A locked gate bars the way out. Fetch the key.',
  },
  {
    name: 'Drowned Galleries',
    cols: 27, rows: 17,
    oilFlasks: 4, hasKey: true,
    lanternCells: 2.45, parSeconds: 140,
    blurb: 'Oil is precious here. Spend it well.',
  },
  {
    name: 'The Long Night',
    cols: 31, rows: 21,
    oilFlasks: 5, hasKey: true,
    lanternCells: 2.3, parSeconds: 190,
    blurb: 'The deepest labyrinth. Carry the light home.',
  },
];

export function levelByIndex(index) {
  const clamped = Math.max(0, Math.min(LEVELS.length - 1, index));
  return LEVELS[clamped];
}

export function starsForTime(level, seconds) {
  if (seconds <= level.parSeconds) return 3;
  if (seconds <= level.parSeconds * 1.7) return 2;
  return 1;
}
