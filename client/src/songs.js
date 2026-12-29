// Original tunes. Each bar is [bass note and chord, melody], four beats long;
// "E5:1.5" is a note and its beats, and R is a rest.
const F = 'F2 A3 C4 F4';
const C = 'C3 G3 C4 E4';
const C7 = 'C3 G3 Bb3 E4';
const Dm = 'D3 A3 D4 F4';
const Bb = 'Bb2 Bb3 D4 F4';
const Am = 'A2 A3 C4 E4';
const Gm = 'G2 Bb3 D4 G4';
const A = 'A2 A3 C#4 E4';

const verse = [
  [Dm, 'D5:1.5 A4:.5 D5:.5 E5:.5 F5:1'],
  [Bb, 'F5:1.5 E5:.5 D5:2'],
  [F, 'C5:1.5 A4:.5 C5:.5 D5:.5 F5:1'],
  [C, 'G5:1.5 F5:.5 E5:2'],
  [Dm, 'A5:1.5 G5:.5 F5:.5 E5:.5 D5:1'],
  [Bb, 'D5:.5 F5:.5 Bb5:1 A5:1 F5:1'],
  [Gm, 'G5:1 A5:.5 Bb5:.5 A5:.5 G5:.5 D5:1'],
  [A, 'E5:1 A4:.5 C#5:.5 E5:1 A5:1']
];
const chorus = [
  [F, 'A5:2 F5:.5 G5:.5 A5:1'],
  [C, 'G5:1.5 E5:.5 C5:2'],
  [Dm, 'F5:1 A5:1 D6:1.5 C6:.5'],
  [Bb, 'Bb5:1.5 A5:.5 F5:2'],
  [F, 'A5:1 C6:1 A5:.5 G5:.5 F5:1'],
  [C, 'G5:1 E5:1 G5:1 C6:1'],
  [Bb, 'D6:1.5 C6:.5 Bb5:1 A5:1']
];

export const SONGS = {
  // Fast and heroic, like the opening of a 90s cartoon.
  adventure: { tempo: 152, lead: 'pulse', rock: true, bars: [...verse, ...verse, ...chorus, [C, 'G5:3 R:1'], ...chorus, [A, 'A5:3 R:1']] },
  town: {
    tempo: 92,
    lead: 'triangle',
    soft: true,
    bars: [
      [F, 'A4:1 C5:1 F5:1.5 E5:.5'],
      [Dm, 'D5:2 A4:1 R:1'],
      [Bb, 'Bb4:1 D5:1 F5:1 D5:1'],
      [C7, 'C5:3 R:1'],
      [F, 'A4:1 C5:1 A5:1.5 G5:.5'],
      [Dm, 'F5:2 D5:1 C5:1'],
      [Bb, 'D5:1 C5:1 Bb4:1 D5:1'],
      [C7, 'C5:3 R:1'],
      [Bb, 'D5:1.5 F5:.5 Bb5:1 A5:1'],
      [C7, 'G5:2 E5:1 C5:1'],
      [Am, 'C5:1 E5:1 A5:1 G5:1'],
      [Dm, 'F5:3 R:1'],
      [Bb, 'D5:1 F5:1 D5:1 Bb4:1'],
      [C7, 'C5:1 D5:1 E5:1 G5:1'],
      [F, 'F5:3 C5:1'],
      [F, 'A4:3 R:1']
    ]
  }
};
