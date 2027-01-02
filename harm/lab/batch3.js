// Bend's own batch, from 2 January 2027. It replaces the twenty Bends in batch1.js, which were rolled before Land or Leave, the 4 second Glide and the slow burns.
// Nobody had voted on those. Set by hand to cover the whole instrument, because rolls bunch up. Never edit a line once it has a vote.
// Brake is the exception: always quick and deep, or it turns into Dive.
// Type, seed, 'land' or 'leave', Reach in semitones, Curve (-100 early, 100 late), Glide in ms, Bite, Clang, Fizz, Dirt.
const BATCH3 = [
  [0, 2210, 'land', 2, 70, 3200, 82, 30, 0, 10],
  [0, 808, 'land', 12, -80, 240, 95, 0, 0, 45],
  [0, 1977, 'land', 19, 0, 1500, 60, 12, 20, 25],
  [0, 1406, 'leave', 2, 0, 4000, 55, 0, 5, 0],
  [0, 5150, 'leave', 24, 45, 800, 88, 50, 0, 60],

  [1, 1138, 'land', 7, -65, 350, 90, 25, 10, 30],
  [1, 4040, 'land', 12, 35, 4000, 45, 8, 30, 5],
  [1, 2112, 'land', 2, 90, 2400, 78, 55, 0, 15],
  [1, 3003, 'leave', 1, 0, 3000, 70, 0, 0, 40],
  [1, 9090, 'leave', 12, 100, 1800, 92, 35, 12, 20],
  [1, 6464, 'leave', 24, -40, 700, 62, 18, 35, 55],

  [2, 3131, 'leave', 36, 20, 220, 95, 0, 0, 30],
  [2, 7474, 'leave', 24, 0, 450, 70, 20, 25, 10],
  [2, 1818, 'leave', 30, 85, 700, 85, 30, 0, 45],
  [2, 4949, 'leave', 18, -60, 320, 60, 0, 35, 0],
  [2, 2626, 'land', 24, -50, 260, 90, 10, 10, 40],
  [2, 6767, 'land', 36, 40, 550, 75, 25, 0, 20],

  [3, 1312, 'land', 2, 10, 2200, 60, 45, 0, 15],
  [3, 5005, 'land', 5, -80, 300, 92, 0, 10, 50],
  [3, 8118, 'land', 19, 35, 1300, 78, 20, 25, 25],
  [3, 2727, 'leave', 3, 90, 3400, 85, 30, 0, 35],
  [3, 9339, 'leave', 7, -35, 800, 70, 10, 30, 10],
  [3, 4774, 'leave', 12, 60, 4000, 50, 5, 5, 0],

  [4, 1661, 'land', 1, 0, 4000, 65, 20, 0, 5],
  [4, 7227, 'land', 7, -70, 600, 88, 0, 15, 50],
  [4, 3883, 'land', 12, 50, 2400, 45, 35, 5, 20],
  [4, 5995, 'leave', 2, 85, 3200, 80, 50, 0, 30],
  [4, 8448, 'leave', 5, -40, 1400, 58, 0, 30, 0],
  [4, 2992, 'leave', 19, 25, 3800, 75, 15, 10, 60],
].map(([t, s, way, reach, curve, glide, ...tone]) => {
  const h = { v: 1, e: 2, t, s, m: [], k: null, away: way === 'leave' }, D = PINCH.knobs(h);
  return PINCH.withK(h, [0, reach, -curve / 100, glide, ...tone].map((v, i) => PINCH.place(D[i], v)));
});
