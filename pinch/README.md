# Pinch

The sampler in the family: grab a small bit of any sound and turn it into something else. Pick a sample, set where it starts, pick an engine and a Type, then Roll.

There is no plugin yet. This is **Pinch Lab**, a page that plays every sound, used to decide which Types are good enough to build.

| Engine | Types | State |
|---|---|---|
| Synth | Rave, Reese, Hoover, Organ, Detroit | **Signed off 2027-01-01. Don't change its sound** |
| Bend | Dive, Lift, Brake, Swoop, Warble | Built, being judged |
| Dub | Throw, Squawk, Melt, Spiral, Runaway | Built, being judged |
| Chop, Loop, Drone | | Not built |

## What's here

- `lab/engine.js`: the sound, in plain JavaScript. It will be the reference for the Blood version
- `lab/worker.js`: runs the engine in the background, so the page never waits for a sound
- `lab/app.js` and `lab/index.html`: the page. Rolling, knobs, load screen, keyboard, beat and judging
- `lab/batch1.js`: round 1, 60 sounds to judge. **Never edit it**
- `lab/presets.js`: finished sounds worth keeping, each with its sample and every setting. **Add to it, never change what's there**
- `lab/samples/`: ten very different test sounds, written by `make_samples.py`. Speech is CMU Flite and the rest is synthesised, so nothing needs clearing. They are for testing, not for shipping
- `lab/hero.py`: draws the Mona Lisa into `hero.svg.txt`. The page holds a copy split into layers, so changes have to be carried across by hand
- `guide/guide.md`: the user guide. `guide/shots.py` retakes its pictures

## Run it

From `pinch/lab/`:

    python3 -m http.server

Then open http://localhost:8000. It needs a server, because browsers won't load samples or workers from a plain file. Votes stay in that browser. The copy on claude.ai keeps its own votes, and they are not in this repo.

## Working on it

From `pinch/lab/`:

| Run | Proves |
|---|---|
| `node test_engine.js` | Every Type on every sample: nothing broken, silent or too loud |
| `node same.js old-engine.js` | A change left the sound alone, over 820 renders |
| `python3 check.py` | Every control on the page |
| `python3 async.py` | Quick taps, fast rolls and running without workers |
| `node hoover.js` | Hoover's pitch surges past the note and settles on it |
| `node bends.js` | Bend's pitch lands on the note, or leaves it, as the switch says |
| `node oct.js` | Reese, Hoover and Organ land in the octave they should |

The Python checks need Playwright with Chromium. To get an old engine to compare with:

    git show <commit>:pinch/lab/engine.js > /tmp/old-engine.js

## Learned the hard way

- Make sounds in a worker. On the page's own thread, one Organ note could freeze everything for seconds.
- Never animate anything with an SVG filter on it. Safari redraws the filter on every frame, and Chrome hides the problem.
- Hearing a sound is not a vote. Nothing counts until someone presses Keep or Bin.
