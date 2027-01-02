// The islands of Tidehaven.
//
// To add a map, draw it here. Every other row sits half a tile to the right.
//   h  home land, where everyone starts      i  an islet to sail to
//   s  hot springs on an islet               .  sea
// `small` is for 2 to 4 players and `large` for 5 or 6.

const GOODS = ['timber', 'reed', 'honey', 'fruit', 'crystal'];
const LAND_FOR = { timber: 'grove', reed: 'marsh', honey: 'meadow', fruit: 'orchard', crystal: 'peaks' };
const GOOD_FROM = Object.fromEntries(Object.entries(LAND_FOR).map(([good, land]) => [land, good]));
const NUMBERS = [5, 9, 4, 10, 6, 8, 3, 11, 6, 8, 5, 9, 4, 10, 3, 11, 2, 12];

const MAPS = {
  shore: {
    sea: false,
    small: ['.hhh..', 'hhhhh.', '.hhhh.', 'hhhhh.', '..hh..'],
    large: ['..hhhh.', 'hhhhhh.', '.hhhhhh', 'hhhhhh.', '.hhhhh.', '..hhh..']
  },
  twins: {
    sea: true,
    small: ['hh..hh.', 'hhh..hh', 'hh..hhh', 'hhh..hh', '.h..hh.'],
    large: ['hhh..hhh.', 'hhhh..hhh', 'hhh..hhhh', 'hhhh..hhh', 'hhh..hhh.']
  },
  cays: {
    sea: true,
    small: ['.hhh..i.', 'hhhhh..i', 'hhhh....', 'hhhhh.ii', '.hh.....', '....ii.s'],
    large: ['.hhhh..ii.', 'hhhhhh...i', 'hhhhhhh...', 'hhhhhh.ii.', '.hhhhh...s', '.hh.......', '....ii.ii.']
  },
  lagoon: {
    sea: true,
    small: ['..hhhh..', '.hh..hh.', 'hh....hh', 'h..si..h', 'hh....hh', '.hh..hh.', '..hhhh..'],
    large: ['..hhhhh..', '.hhh.hhh.', 'hhh...hhh', 'hh..s..hh', 'hh.isi.hh', 'hh.....hh', '.hhh.hhh.', '..hhhhh..']
  },
  crescent: {
    sea: true,
    small: ['..hhhh...', '.hhh.....', 'hhh....ii', 'hhh...s..', 'hhh....ii', '.hhh.....', '..hhhh...'],
    large: ['..hhhhh...', '.hhhh...i.', 'hhhh......', 'hhhh...is.', 'hhhh...ii.', 'hhhh......', '.hhhh...i.', '..hhhhh...']
  },
  uncharted: { sea: true } // drawn at random for every game
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];
function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Whole-number positions, so ids can say where things are. Tiles are at
// "x,y"; a corner's id is its own position, and a path's is its two corners.
const AROUND = [[2, 0], [1, 3], [-1, 3], [-2, 0], [-1, -3], [1, -3]];
const CORNERS = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]];
const at = (x, y) => `${x},${y}`;
const shift = (id, [dx, dy]) => { const [x, y] = id.split(',').map(Number); return at(x + dx, y + dy); };
const pathId = (a, b) => [a, b].sort().join('|');

function read(rows) {
  const land = new Map();
  rows.forEach((row, r) => [...row].forEach((kind, col) => {
    if (kind !== '.') land.set(at(2 * col + (r % 2), 3 * r), kind);
  }));
  return land;
}

// One big home island, then islets kept a sea tile away from everything else.
function uncharted(large) {
  const [width, height, home, islets] = large ? [11, 7, 30, 10] : [9, 6, 19, 8];
  const inside = (id) => { const [x, y] = id.split(',').map(Number); return x >= 0 && x < width * 2 && y >= 0 && y < height * 3; };
  const near = (id) => AROUND.map((d) => shift(id, d)).filter(inside);
  const land = new Map();
  const row = Math.floor(height / 2);
  land.set(at(4 + (row % 2), row * 3), 'h');
  while (land.size < home) {
    // Favouring places with more land around them keeps the island in one lump.
    const edge = [...land.keys()].flatMap(near).filter((id) => !land.has(id));
    land.set(pick(edge), 'h');
  }
  let springs = 1;
  const every = shuffle(Array.from({ length: height }, (_, r) => Array.from({ length: width }, (__, c) => at(2 * c + (r % 2), 3 * r))).flat());
  for (const start of every) {
    if (land.size >= home + islets) break;
    const free = (id, own) => !land.has(id) && near(id).every((other) => !land.has(other) || own.includes(other));
    if (!free(start, [])) continue;
    const own = [start];
    const size = 1 + Math.floor(Math.random() * 3);
    while (own.length < size) {
      const more = own.flatMap(near).filter((id) => !own.includes(id) && free(id, own));
      if (!more.length) break;
      own.push(pick(more));
    }
    own.forEach((id) => { land.set(id, springs > 0 ? 's' : 'i'); springs -= 1; });
  }
  return land;
}

function buildBoard(name, playerCount) {
  const map = MAPS[name];
  const large = playerCount > 4;
  const land = map.small ? read(large ? map.large : map.small) : uncharted(large);
  const tiles = new Map();
  land.forEach((kind, id) => tiles.set(id, { id, kind, land: null, number: null, isle: null }));
  land.forEach((kind, id) => AROUND.forEach((d) => {
    const next = shift(id, d);
    if (!tiles.has(next)) tiles.set(next, { id: next, kind: '.', land: 'sea', number: null, isle: null });
  }));

  // Which tiles make up each island.
  let isle = 0;
  land.forEach((_, start) => {
    if (tiles.get(start).isle !== null) return;
    const queue = [start];
    while (queue.length) {
      const id = queue.pop();
      const tile = tiles.get(id);
      if (!tile || tile.kind === '.' || tile.isle !== null) continue;
      tile.isle = isle;
      AROUND.forEach((d) => queue.push(shift(id, d)));
    }
    isle += 1;
  });

  const homes = [...tiles.values()].filter((t) => t.kind === 'h');
  const dunes = Math.max(1, Math.round(homes.length / 19));
  const lands = shuffle([
    ...Array(dunes).fill('dunes'),
    ...Array.from({ length: homes.length - dunes }, (_, i) => LAND_FOR[['timber', 'fruit', 'honey', 'reed', 'crystal'][i % 5]])
  ]);
  homes.forEach((tile, i) => { tile.land = lands[i]; });
  const isletLands = shuffle(Object.values(LAND_FOR));
  [...tiles.values()].filter((t) => t.kind === 'i').forEach((tile, i) => { tile.land = isletLands[i % 5]; });
  tiles.forEach((tile) => { if (tile.kind === 's') tile.land = 'springs'; });

  // The two likeliest numbers, 6 and 8, are kept apart.
  const numbered = [...tiles.values()].filter((t) => t.land !== 'sea' && t.land !== 'dunes');
  const numbers = numbered.map((_, i) => NUMBERS[i % NUMBERS.length]);
  const likely = numbers.filter((n) => n === 6 || n === 8);
  const others = numbers.filter((n) => n !== 6 && n !== 8);
  for (let tries = 0; tries < 500; tries += 1) {
    const apart = new Set();
    shuffle(numbered).forEach(({ id }) => {
      if (apart.size < likely.length && !AROUND.some((d) => apart.has(shift(id, d)))) apart.add(id);
    });
    if (apart.size < likely.length) continue;
    const [first, rest] = [shuffle(likely), shuffle(others)];
    numbered.forEach((tile) => { tile.number = (apart.has(tile.id) ? first : rest).pop(); });
    break;
  }

  const corners = new Map();
  const paths = new Map();
  tiles.forEach((tile) => {
    const ring = CORNERS.map((d) => shift(tile.id, d));
    ring.forEach((id, i) => {
      if (!corners.has(id)) corners.set(id, { id, tiles: [], paths: [], isle: null, port: null });
      const corner = corners.get(id);
      corner.tiles.push(tile.id);
      if (tile.isle !== null) corner.isle = tile.isle;
      if (tile.kind === 'h') corner.home = true;
      const next = ring[(i + 1) % 6];
      const key = pathId(id, next);
      if (!paths.has(key)) paths.set(key, { id: key, ends: key.split('|'), trail: false, boat: false, lands: 0, tiles: [] });
      const path = paths.get(key);
      path.tiles.push(tile.id);
      if (tile.land === 'sea') path.boat = map.sea;
      else { path.trail = true; path.lands += 1; }
    });
  });
  paths.forEach((path) => path.ends.forEach((id) => corners.get(id).paths.push(path.id)));

  // Ports sit on the home coast, never side by side.
  const coast = shuffle([...paths.values()].filter((p) => p.lands === 1 && p.ends.every((id) => corners.get(id).home)));
  const wanted = Math.min(large ? 11 : 9, Math.round(coast.length / 3.3));
  const kinds = [...GOODS, ...Array(Math.max(0, wanted - 5)).fill('any')]; // the coast is already shuffled
  const taken = new Set();
  const ports = [];
  coast.forEach((path) => {
    if (ports.length >= wanted || path.ends.some((id) => taken.has(id))) return;
    // Two ports facing the same sea tile would be drawn over each other.
    const sea = path.tiles.find((id) => tiles.get(id).land === 'sea');
    if (ports.some((other) => other.sea === sea)) return;
    const port = { path: path.id, kind: kinds[ports.length], sea };
    ports.push(port);
    path.ends.forEach((id) => {
      corners.get(id).port = port.kind;
      corners.get(id).paths.forEach((p) => paths.get(p).ends.forEach((end) => taken.add(end)));
    });
  });

  return { map: name, sea: map.sea, tiles, corners, paths, ports };
}

const otherEnd = (path, id) => (path.ends[0] === id ? path.ends[1] : path.ends[0]);

module.exports = { MAPS, GOODS, GOOD_FROM, buildBoard, shuffle, otherEnd };
