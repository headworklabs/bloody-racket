// Presets that come with the lab. New ones are made on the page and live in its database until they're copied here. A preset is the whole thing: the sample, where it starts, the sound, and how it's played.
// Never change one once it's here. `h` is the sound, `shape` is Gate, Decay, Sustain, Release and the octave, as the page keeps them.
const PRESETS = [
  { name: 'Dive 179', smp: 'metal-hit', start: 0, h: { v: 1, e: 2, t: 0, s: 179, m: [], k: [.5, .543, 1, .8569, .8, .45, 0, 0], g: 2, away: true },
    shape: { gate: true, d: .7387, s: 1, oct: 0, tails: [0, 1300], away: true }, attack: 44, echo: { amt: .35, step: -1 }, level: 0 },
];
