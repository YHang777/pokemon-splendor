// Who appears on the cards.
//
// To replace a whole evolution family, change `name` and `image` for its three
// members and put the pictures in client/public/pokemon-images/.
// Never change `slot`: it links the family to its costs in pokemonData.js.

module.exports = {
  bulbasaur: [
    { slot: 'bulbasaur', name: 'Bulbasaur', image: 'bulbasaur.png' },
    { slot: 'ivysaur', name: 'Ivysaur', image: 'ivysaur.png' },
    { slot: 'venusaur', name: 'Venusaur', image: 'venusaur.png' }
  ],
  charmander: [
    { slot: 'charmander', name: 'Charmander', image: 'charmander.png' },
    { slot: 'charmeleon', name: 'Charmeleon', image: 'charmeleon.png' },
    { slot: 'charizard', name: 'Charizard', image: 'charizard.png' }
  ],
  squirtle: [
    { slot: 'squirtle', name: 'Squirtle', image: 'squirtle.png' },
    { slot: 'wartortle', name: 'Wartortle', image: 'wartortle.png' },
    { slot: 'blastoise', name: 'Blastoise', image: 'blastoise.png' }
  ],
  caterpie: [
    { slot: 'caterpie', name: 'Caterpie', image: 'caterpie.png' },
    { slot: 'metapod', name: 'Metapod', image: 'metapod.png' },
    { slot: 'butterfree', name: 'Butterfree', image: 'butterfree.png' }
  ],
  weedle: [
    { slot: 'weedle', name: 'Weedle', image: 'weedle.png' },
    { slot: 'kakuna', name: 'Kakuna', image: 'kakuna.png' },
    { slot: 'beedrill', name: 'Beedrill', image: 'beedrill.png' }
  ],
  pidgey: [
    { slot: 'pidgey', name: 'Pidgey', image: 'pidgey.png' },
    { slot: 'pidgeotto', name: 'Pidgeotto', image: 'pidgeotto.png' },
    { slot: 'pidgeot', name: 'Pidgeot', image: 'pidgeot.png' }
  ],
  nidoran: [
    { slot: 'nidoran', name: 'Nidoran', image: 'nidoran-f.png' },
    { slot: 'nidorina', name: 'Nidorina', image: 'nidorina.png' },
    { slot: 'nidoqueen', name: 'Nidoqueen', image: 'nidoqueen.png' }
  ],
  oddish: [
    { slot: 'oddish', name: 'Oddish', image: 'oddish.png' },
    { slot: 'gloom', name: 'Gloom', image: 'gloom.png' },
    { slot: 'vileplume', name: 'Vileplume', image: 'vileplume.png' }
  ],
  poliwag: [
    { slot: 'poliwag', name: 'Poliwag', image: 'poliwag.png' },
    { slot: 'poliwhirl', name: 'Poliwhirl', image: 'poliwhirl.png' },
    { slot: 'poliwrath', name: 'Poliwrath', image: 'poliwrath.png' }
  ],
  abra: [
    { slot: 'abra', name: 'Abra', image: 'abra.png' },
    { slot: 'kadabra', name: 'Kadabra', image: 'kadabra.png' },
    { slot: 'alakazam', name: 'Alakazam', image: 'alakazam.png' }
  ],
  machop: [
    { slot: 'machop', name: 'Machop', image: 'machop.png' },
    { slot: 'machoke', name: 'Machoke', image: 'machoke.png' },
    { slot: 'machamp', name: 'Machamp', image: 'machamp.png' }
  ],
  bellsprout: [
    { slot: 'bellsprout', name: 'Bellsprout', image: 'bellsprout.png' },
    { slot: 'weepinbell', name: 'Weepinbell', image: 'weepinbell.png' },
    { slot: 'victreebel', name: 'Victreebel', image: 'victreebel.png' }
  ],
  geodude: [
    { slot: 'geodude', name: 'Geodude', image: 'geodude.png' },
    { slot: 'graveler', name: 'Graveler', image: 'graveler.png' },
    { slot: 'golem', name: 'Golem', image: 'golem.png' }
  ],
  gastly: [
    { slot: 'gastly', name: 'Gastly', image: 'gastly.png' },
    { slot: 'haunter', name: 'Haunter', image: 'haunter.png' },
    { slot: 'gengar', name: 'Gengar', image: 'gengar.png' }
  ],
  dratini: [
    { slot: 'dratini', name: 'Dratini', image: 'dratini.png' },
    { slot: 'dragonair', name: 'Dragonair', image: 'dragonair.png' },
    { slot: 'dragonite', name: 'Dragonite', image: 'dragonite.png' }
  ],
  eevee: [
    { slot: 'eevee', name: 'Eevee', image: 'eevee.png' }
  ],
  lapras: [
    { slot: 'lapras', name: 'Lapras', image: 'lapras.png' }
  ],
  snorlax: [
    { slot: 'snorlax', name: 'Snorlax', image: 'snorlax.png' }
  ],
  ditto: [
    { slot: 'ditto', name: 'Ditto', image: 'ditto.png' }
  ],
  aerodactyl: [
    { slot: 'aerodactyl', name: 'Aerodactyl', image: 'aerodactyl.png' }
  ],
  mew: [
    { slot: 'mew', name: 'Mew', image: 'mew.png' }
  ],
  mewtwo: [
    { slot: 'mewtwo', name: 'Mewtwo', image: 'mewtwo.png' }
  ],
  zapdos: [
    { slot: 'zapdos', name: 'Zapdos', image: 'zapdos.png' }
  ],
  articuno: [
    { slot: 'articuno', name: 'Articuno', image: 'articuno.png' }
  ],
  moltres: [
    { slot: 'moltres', name: 'Moltres', image: 'moltres.png' }
  ],

  // Only with 5 or 6 players
  torchic: [
    { slot: 'torchic', name: 'Torchic', image: 'torchic.webp' },
    { slot: 'combusken', name: 'Combusken', image: 'combusken.webp' },
    { slot: 'blaziken', name: 'Blaziken', image: 'blaziken.webp' }
  ],
  froakie: [
    { slot: 'froakie', name: 'Froakie', image: 'froakie.webp' },
    { slot: 'frogadier', name: 'Frogadier', image: 'frogadier.webp' },
    { slot: 'greninja', name: 'Greninja', image: 'greninja.webp' }
  ],
  gible: [
    { slot: 'gible', name: 'Gible', image: 'gible.webp' },
    { slot: 'gabite', name: 'Gabite', image: 'gabite.webp' },
    { slot: 'garchomp', name: 'Garchomp', image: 'garchomp.webp' }
  ],
  ralts: [
    { slot: 'ralts', name: 'Ralts', image: 'ralts.webp' },
    { slot: 'kirlia', name: 'Kirlia', image: 'kirlia.webp' },
    { slot: 'gardevoir', name: 'Gardevoir', image: 'gardevoir.webp' }
  ],
  pichu: [
    { slot: 'pichu', name: 'Pichu', image: 'pichu.webp' },
    { slot: 'pikachu', name: 'Pikachu', image: 'pikachu.webp' },
    { slot: 'raichu', name: 'Raichu', image: 'raichu.webp' }
  ],
  kangaskhan: [
    { slot: 'kangaskhan', name: 'Kangaskhan', image: 'kangaskhan.webp' }
  ],
  mimikyu: [
    { slot: 'mimikyu', name: 'Mimikyu', image: 'mimikyu.webp' }
  ],
  lugia: [
    { slot: 'lugia', name: 'Lugia', image: 'lugia.webp' }
  ],
  hooh: [
    { slot: 'hooh', name: 'Ho-Oh', image: 'ho-oh.webp' }
  ]
};
