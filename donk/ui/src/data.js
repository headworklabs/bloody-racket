// The seven engines, low to high. `kind` is the number the sound engine knows each one by.
// A type is [name, style, sub]. Style 9 is the free roll; `sub` picks a family of hats by seed.
const FREE = 9;
const ENGINES = [
  { name: 'Kick', kind: 6, note: 29, level: -6, types: [['Sub', 0], ['Punch', 1], ['Electro', 2], ['Hard', 3], ['Broken', 4]] },
  { name: 'Tom', kind: 1, note: 41, level: -9, types: [['Simmons', 0], ['Deep', 1], ['Ring-mod', 2], ['Noisy', 3], ['Tuned pair', 4]] },
  { name: 'Donk', kind: 0, note: 41, level: -8, types: [['Bounce', 0], ['Hollow', 1], ['Rubber', 2], ['Metallic', 3], ['Dirty', 4]] },
  { name: 'Snare', kind: 3, note: 53, up: 12, level: -8, types: [['Tonal', 5], ['Rim', 1], ['Clap', 2], ['Noisy', 3], ['Two-tone', 4]] },
  { name: 'Perc', kind: 2, note: 53, up: 12, level: -11, types: [['Block', 0], ['Ping', 1], ['Zap', 2], ['Ring-mod', 3], ['Crushed', 4], ['Pluck', 5]] },
  { name: 'Metal', kind: 4, note: 53, letter: true, level: -13, types: [['Trash crash', 0], ['Gong', 1], ['Ride', 2], ['Cowbell', 3], ['Shimmer', 4]] },
  { name: 'Hat', kind: 5, note: 53, letter: true, level: -12, types: [['Crisp', FREE, 0], ['Resonant', FREE, 1], ['Tonal', FREE, 2], ['Aliased', FREE, 3], ['Phased', FREE, 4], ['Glitch', FREE, 5]] },
];
// Kinds of Tonal snare, by the engine's number, and the order the menu shows them in.
// "Top three" rolls the ones James kept every time.
const TONAL = ['Pitched-up', 'Tap', 'EQ clap', 'Resonator', 'Knock', 'Pair'];
const TOP_THREE = [0, 1, 3];
const KIND_MENU = [-1, 0, 1, 3, 4, 5, 2];
// The engine's knob order, and where each one sits in the drawer.
const KNOBS = ['Tune', 'Drop', 'Speed', 'Clang', 'Bite', 'Ring', 'Dirt', 'Decay'];
const LAYOUT = [0, 1, 2, 7, 3, 4, 5, 6];
const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const HISTORY = 6;
const MIN_DB = -36, MAX_DB = 6;
