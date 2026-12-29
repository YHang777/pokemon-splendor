const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const G = require('./gameLogic');
const { CARDS, cardId } = require('./pokemonData');

const PICTURES = path.join(__dirname, '../client/public/pokemon-images');
const A = G.ACTIONS;
const all = Object.values(CARDS).flat();
// Tests name cards by their permanent slot, so they pass whoever is on the cards.
const card = (slotId) => all.find((c) => c.id === cardId(slotId));
const byId = (id) => all.find((c) => c.id === id);
const newGame = (n = 2) =>
  G.initializeGame(Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })));
const act = (g, action) => G.processAction(g, g.players[g.currentPlayerIndex].id, action);
const total = (tokens) => Object.values(tokens).reduce((a, b) => a + b, 0);
// Put a specific card face up, returning the displaced one to the deck.
function show(g, id) {
  const c = card(id);
  if (g.display[c.tier].includes(c)) return;
  g.decks[c.tier] = g.decks[c.tier].filter((x) => x !== c);
  g.decks[c.tier].push(g.display[c.tier][0]);
  g.display[c.tier][0] = c;
}
const own = (g, p, ...ids) => ids.forEach((id) => {
  const c = card(id);
  g.decks[c.tier] = g.decks[c.tier].filter((x) => x !== c);
  g.display[c.tier] = g.display[c.tier].filter((x) => x !== c);
  g.players[p].caught.push(c);
});
const take3 = { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'great', 'ultra'] };

test('card data: counts, images, and no evolution paid in its own colour', () => {
  assert.deepEqual(Object.values(CARDS).map((c) => c.length), [35, 30, 15, 5, 5]);
  assert.equal(new Set(all.map((c) => c.id)).size, 90);
  all.forEach((c) => {
    assert.ok(fs.existsSync(path.join(PICTURES, c.image)), c.image);
    assert.ok(!c.evolutionCost?.[c.ballType], c.id);
  });
  const typesByFamily = {};
  all.forEach((c) => (typesByFamily[c.family] ??= new Set()).add(c.ballType));
  Object.entries(typesByFamily).forEach(([f, types]) => assert.equal(types.size, 1, f));
});

test('setup by player count', () => {
  [[2, 4, 5, 90], [3, 5, 5, 90], [4, 7, 5, 90], [5, 8, 6, 121], [6, 10, 7, 121]].forEach(([n, tokens, wilds, cards]) => {
    const g = newGame(n);
    G.COLOURS.forEach((c) => assert.equal(g.tokenSupply[c], tokens));
    assert.equal(g.tokenSupply.master, wilds);
    assert.equal([...Object.values(g.decks), ...Object.values(g.display)].flat().length, cards);
    assert.deepEqual(Object.values(g.display).map((r) => r.length), [4, 4, 4, 1, 1]);
  });
});

test('taking tokens', () => {
  const g = newGame();
  assert.ok(!act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'great'] }).success);
  assert.ok(!act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'poke', 'great'] }).success);
  assert.ok(!act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'great', 'master'] }).success);
  assert.ok(!act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'great', 'nope'] }).success);
  assert.ok(act(g, { type: A.TAKE_TWO_SAME, ballType: 'poke' }).success);
  assert.ok(!act(g, { type: A.TAKE_TWO_SAME, ballType: 'poke' }).success);
  assert.ok(!act(g, { type: A.TAKE_TWO_SAME, ballType: 'nope' }).success);
  Object.assign(g.tokenSupply, { poke: 1, great: 1, ultra: 0, heal: 0, quick: 0 });
  assert.ok(act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'great'] }).success);
});

test('malformed actions are rejected without crashing', () => {
  const g = newGame();
  const before = JSON.stringify(g);
  [null, 5, {}, { type: 'constructor' }, { type: A.TAKE_DIFFERENT }, { type: A.RESERVE, tier: 'x' },
    { type: A.CATCH }, { type: A.DISCARD, tokens: { poke: -1 } }, { type: A.PASS }, { type: A.EVOLVE }]
    .forEach((a) => assert.ok(!act(g, a).success, JSON.stringify(a)));
  assert.ok(!G.processAction(g, 'p1', take3).success);
  assert.equal(JSON.stringify(g), before);
});

test('wild tokens cover a shortfall, and special cards still need their own', () => {
  const g = newGame();
  const p = g.players[0];
  show(g, 'oddish-3'); // 3 great
  Object.assign(p.tokens, { great: 1, master: 1 });
  assert.equal(G.paymentFor(p, card('oddish-3')), null);
  p.tokens.master = 2;
  assert.ok(act(g, { type: A.CATCH, cardId: cardId('oddish-3') }).success);
  assert.equal(total(p.tokens), 0);
  Object.assign(p.tokens, { quick: 3, poke: 2, master: 0 });
  assert.equal(G.paymentFor(p, card('eevee-1')), null);
  p.tokens.master = 1;
  assert.equal(G.paymentFor(p, card('eevee-1')).master, 1);
});

test('reserving: limit, no wild left, blind draw hidden from opponents, then catch it', () => {
  const g = newGame();
  const special = g.display.rare[0].id;
  assert.ok(!act(g, { type: A.RESERVE, cardId: special }).success);
  assert.ok(!act(g, { type: A.RESERVE, tier: 'legendary' }).success);
  g.tokenSupply.master = 0;
  assert.ok(act(g, { type: A.RESERVE, tier: 'tier1' }).success);
  const p = g.players[0];
  assert.equal(p.tokens.master, 0);
  assert.deepEqual(G.viewFor(g, 'p1').players[0].reserved, [{ hidden: true, tier: 'tier1' }]);
  assert.equal(G.viewFor(g, 'p0').players[0].reserved[0].id, p.reserved[0].id);
  assert.equal(G.viewFor(g, 'p1').decks, undefined);
  act(g, take3);
  Object.assign(p.tokens, p.reserved[0].cost);
  assert.ok(act(g, { type: A.CATCH, cardId: p.reserved[0].id }).success);
  assert.equal(p.reserved.length, 0);
  assert.equal(p.caught.length, 1);
});

test('evolving both stages replaces points and bonus, after the main action', () => {
  const g = newGame();
  const p = g.players[0];
  own(g, 0, 'charmander-1', 'gastly-1', 'gastly-2', 'nidoran-1');
  g.display.tier2 = g.display.tier2.filter((c) => c.family !== card('charmander-1').family);
  show(g, 'charmeleon-1');
  assert.ok(act(g, take3).success);
  assert.equal(g.step, 'evolve');
  assert.equal(g.currentPlayerIndex, 0);
  assert.ok(act(g, { type: A.EVOLVE, fromId: cardId('charmander-1'), toId: cardId('charmeleon-1') }).success);
  assert.equal(g.currentPlayerIndex, 1);
  assert.equal(G.pointsOf(p), 4); // gastly 1 + charmeleon 3, charmander's 1 gone
  assert.equal(G.bonusesOf(p).great, 1);
  assert.equal(p.tucked.length, 1);
  act(g, { type: A.RESERVE, tier: 'tier1' });

  own(g, 0, 'squirtle-1', 'squirtle-2', 'machop-1', 'machop-2');
  // Remove other possible targets so only the final stage is on offer.
  ['tier2', 'tier3'].forEach((t) => { g.display[t] = []; });
  g.decks.tier3 = g.decks.tier3.filter((c) => c.id !== cardId('charizard-1'));
  p.reserved.push(card('charizard-1'));
  p.tokens.poke = 0;
  assert.ok(act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['great', 'heal', 'quick'] }).success);
  assert.ok(act(g, { type: A.EVOLVE, fromId: cardId('charmeleon-1'), toId: cardId('charizard-1') }).success);
  assert.equal(p.tucked.length, 2);
  assert.ok(p.caught.some((c) => c.id === cardId('charizard-1')));
});

test('over 10 tokens the player chooses what to return', () => {
  const g = newGame(4);
  const p = g.players[0];
  Object.assign(p.tokens, { heal: 5, quick: 4 });
  act(g, take3);
  assert.equal(g.step, 'discard');
  assert.ok(!act(g, { type: A.DISCARD, tokens: { heal: 1 } }).success);
  assert.ok(!act(g, { type: A.DISCARD, tokens: { heal: 3, poke: -1 } }).success);
  assert.ok(act(g, { type: A.DISCARD, tokens: { heal: 2 } }).success);
  assert.equal(total(p.tokens), 10);
  assert.equal(g.currentPlayerIndex, 1);
});

test('18 points finishes the round, then tucked cards break ties', () => {
  const g = newGame(3);
  const five = ['venusaur-1', 'dragonite-1', 'blastoise-1'];
  own(g, 1, ...five, 'nidoqueen-1');
  Object.values(g.display).forEach((r) => { r.length = 0; });
  act(g, take3);
  assert.equal(g.phase, 'playing');
  act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'great', 'heal'] });
  assert.ok(g.finalRound);
  assert.equal(g.phase, 'playing');
  g.players[2].caught.push(card('charizard-1'), card('alakazam-1'), card('venusaur-1'), card('pidgeot-1'));
  g.players[2].tucked.push(card('abra-1'));
  act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'great', 'heal'] });
  assert.equal(g.phase, 'finished');
  assert.deepEqual(g.winnerIds, ['p2']);
});

test('a player leaving is skipped, and the last one left wins', () => {
  const g = newGame(3);
  G.removePlayer(g, 'p0');
  assert.equal(g.currentPlayerIndex, 1);
  act(g, take3);
  act(g, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'heal', 'quick'] });
  assert.equal(g.currentPlayerIndex, 1);
  G.removePlayer(g, 'p1');
  assert.deepEqual(g.winnerIds, ['p2']);
});

test('300 simulated games finish with every token and card accounted for', () => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const seen = { evolve: 0, discard: 0, special: 0 };
  for (let n = 0; n < 300; n++) {
    const g = newGame(2 + (n % 3));
    const tokens = total(g.tokenSupply);
    let steps = 0;
    while (g.phase === 'playing') {
      assert.ok(++steps < 5000, 'game never ended');
      const p = g.players[g.currentPlayerIndex];
      const { you } = G.viewFor(g, p.id);
      let a;
      if (g.step === 'evolve') {
        a = { type: A.EVOLVE, ...pick(you.evolutions) }; seen.evolve++;
      } else if (g.step === 'discard') {
        const back = {};
        for (let i = 0; i < you.excessTokens; i++) {
          const t = pick(Object.keys(p.tokens).filter((k) => p.tokens[k] > (back[k] || 0)));
          back[t] = (back[t] || 0) + 1;
        }
        a = { type: A.DISCARD, tokens: back }; seen.discard++;
      } else {
        const buys = Object.keys(you.payments).sort((x, y) => byId(y).vp - byId(x).vp);
        const colours = G.COLOURS.filter((c) => g.tokenSupply[c] > 0).sort(() => Math.random() - 0.5);
        // A row is only empty once its deck is.
        const tier = pick(['tier1', 'tier2', 'tier3'].filter((t) => g.display[t].length)) || 'tier3';
        if (buys.length) {
          a = { type: A.CATCH, cardId: buys[0] };
          if (byId(buys[0]).energyBonus) seen.special++;
        } else if (p.reserved.length < 3 && g.display[tier].length && (Math.random() < 0.2 || !colours.length)) {
          a = { type: A.RESERVE, cardId: pick(g.display[tier]).id };
        } else if (colours.length) a = { type: A.TAKE_DIFFERENT, ballTypes: colours.slice(0, 3) };
        else a = { type: you.mustPass ? A.PASS : A.RESERVE, tier };
      }
      const r = act(g, a);
      assert.ok(r.success, `${r.error} ${JSON.stringify(a)}`);
      assert.equal(total(g.tokenSupply) + g.players.reduce((s, x) => s + total(x.tokens), 0), tokens);
      assert.ok([g.tokenSupply, ...g.players.map((x) => x.tokens)].every((t) => Object.values(t).every((v) => v >= 0)));
      const ids = [...Object.values(g.decks).flat(), ...Object.values(g.display).flat(),
        ...g.players.flatMap((x) => [...x.caught, ...x.tucked, ...x.reserved])].map((c) => c.id);
      assert.equal(ids.length, 90);
      assert.equal(new Set(ids).size, 90);
      if (g.step === 'action') assert.ok(total(p.tokens) <= 10);
    }
    assert.ok(g.winnerIds.length >= 1);
    assert.ok(Math.max(...g.players.map(G.pointsOf)) >= 18);
  }
  Object.entries(seen).forEach(([k, v]) => assert.ok(v > 0, `${k} never happened`));
});

test('host rules change the target, both limits and evolving', () => {
  const start = (rules) => G.initializeGame([{ id: 'p0', name: 'A' }, { id: 'p1', name: 'B' }], rules);
  assert.deepEqual(newGame().rules, G.STANDARD_RULES);
  assert.ok(G.isRule('targetPoints', 24));
  [['targetPoints', 19], ['constructor', 18], ['tokenLimit', '10'], [null, 1]].forEach(([n, v]) => assert.ok(!G.isRule(n, v)));

  const high = start({ targetPoints: 24 });
  own(high, 0, 'venusaur-1', 'dragonite-1', 'blastoise-1', 'nidoqueen-1');
  Object.values(high.display).forEach((row) => { row.length = 0; });
  assert.ok(G.pointsOf(high.players[0]) >= 18 && G.pointsOf(high.players[0]) < 24);
  act(high, take3);
  assert.equal(high.finalRound, false);

  const tight = start({ tokenLimit: 8, reserveLimit: 1 });
  assert.ok(act(tight, { type: A.RESERVE, tier: 'tier1' }).success);
  act(tight, take3);
  assert.match(act(tight, { type: A.RESERVE, tier: 'tier1' }).error, /1 reserved card$/);
  Object.assign(tight.players[0].tokens, { heal: 3, quick: 2 });
  act(tight, take3);
  assert.equal(tight.step, 'discard');
  assert.equal(G.viewFor(tight, 'p0').you.excessTokens, 1);

  [[1, 'p1'], [0, 'p0']].forEach(([evolutions, next]) => {
    const g = start({ evolutions });
    own(g, 0, 'charmander-1', 'gastly-1', 'gastly-2', 'nidoran-1', 'squirtle-1', 'squirtle-2', 'machop-1', 'machop-2');
    ['tier2', 'tier3'].forEach((t) => { g.display[t] = []; });
    g.players[0].reserved.push(card('charmeleon-1'), card('charizard-1'));
    act(g, take3);
    assert.ok(act(g, { type: A.EVOLVE, fromId: cardId('charmander-1'), toId: cardId('charmeleon-1') }).success);
    assert.equal(g.players[g.currentPlayerIndex].id, next);
    if (evolutions === 0) {
      assert.equal(g.step, 'evolve');
      assert.ok(act(g, { type: A.SKIP_EVOLVE }).success);
      assert.equal(g.currentPlayerIndex, 1);
    }
  });
});

test('the game ends when the cards run out, or nothing happens for 10 rounds', () => {
  const empty = newGame();
  own(empty, 1, 'gastly-1');
  [empty.display, empty.decks].forEach((group) => Object.keys(group).forEach((tier) => { group[tier] = []; }));
  act(empty, take3);
  assert.equal(empty.phase, 'playing');
  act(empty, { type: A.TAKE_DIFFERENT, ballTypes: ['poke', 'heal', 'quick'] });
  assert.equal(empty.phase, 'finished');
  assert.deepEqual(empty.winnerIds, ['p1']);

  const quiet = newGame();
  for (let turn = 1; turn <= 20; turn += 1) {
    assert.equal(quiet.phase, 'playing');
    quiet.players.forEach((p) => Object.keys(p.tokens).forEach((t) => { p.tokens[t] = 0; }));
    G.COLOURS.forEach((t) => { quiet.tokenSupply[t] = 4; });
    assert.ok(act(quiet, take3).success);
  }
  assert.equal(quiet.phase, 'finished');
});

test('if the one who reached the target leaves, the game goes on', () => {
  const G = require('./gameLogic');
  const { CARDS } = require('./pokemonData');
  const game = G.initializeGame(['a', 'b', 'c'].map((id) => ({ id, name: id })));
  game.players[0].caught = Object.values(CARDS).flat().filter((card) => card.vp >= 3).slice(0, 7);
  G.processAction(game, 'a', { type: 'take_different', ballTypes: G.COLOURS.slice(0, 3) });
  G.processAction(game, 'a', { type: 'skip_evolve' });
  assert.equal(game.finalRound, true);
  G.removePlayer(game, 'a');
  assert.equal(game.finalRound, false);
  G.processAction(game, 'b', { type: 'take_different', ballTypes: G.COLOURS.slice(0, 3) });
  G.processAction(game, 'c', { type: 'take_different', ballTypes: G.COLOURS.slice(2, 5) });
  assert.equal(game.phase, 'playing');
});

test('the cards for 5 and 6 players: pictures, colours, and as fair as the others', () => {
  const { EXTRA_CARDS } = require('./pokemonData');
  const more = Object.values(EXTRA_CARDS).flat();
  assert.deepEqual(Object.values(EXTRA_CARDS).map((c) => c.length), [12, 10, 5, 2, 2]);
  assert.equal(new Set([...all, ...more].map((c) => c.id)).size, 121);
  const shape = (c) => [c.tier, c.vp, c.energyBonus, ...Object.values(c.cost).sort(), 'e', ...Object.values(c.evolutionCost || {})].join();
  const known = new Set(all.map(shape));
  more.forEach((c) => {
    assert.ok(fs.existsSync(path.join(PICTURES, c.image)), c.image);
    assert.ok(!c.evolutionCost?.[c.ballType], c.id);
    assert.ok(known.has(shape(c)), `${c.id} costs what some other card does`);
  });
  ['tier1', 'tier2', 'tier3'].forEach((tier) => assert.equal(new Set(EXTRA_CARDS[tier].map((c) => c.ballType)).size, 5));
});
