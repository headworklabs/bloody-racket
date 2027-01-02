# Harm

Called Pinch until 2 January 2027. The sampler in the family: grab a small bit of any sound and turn it into something else. Pick a sample, set where it starts, pick an engine and a Type, then Roll.

There is no plugin yet. There are two things here:

- **Harm Lab** (`lab/`), a page that plays every sound, used to decide which Types are good enough to build.
- **The approved design** (`design/`), and a [brief](design/brief.md) for building it.

| Engine | Types | State |
|---|---|---|
| Synth | Rave, Reese, Hoover, Organ, Detroit | **Signed off 2027-01-01. Don't change its sound** |
| Bend | Dive, Lift, Brake, Swoop, Warble | **Signed off 2027-01-02. Don't change its sound** |
| Dub | Throw, Squawk, Melt, Spiral, Runaway | Built, being judged |
| Chop, Loop, Drone | | Not built |

## What's here

- `lab/engine.js`: the sound, in plain JavaScript. It will be the reference for the Blood version
- `lab/worker.js`: runs the engine in the background, so the page never waits for a sound
- `lab/app.js` and `lab/index.html`: the page. Rolling, knobs, load screen, keyboard, beat and judging
- `lab/batch1.js`: round 1, for Synth and Dub. **Never edit it**. Its twenty Bends are no longer shown, but `same.js` still uses them
- `lab/batch3.js`: Bend's sounds to judge, set by hand to cover the whole range. They replaced batch 1's, which nobody had voted on
- `lab/presets.js`: presets that come with the lab. New ones are made with **Make Preset** and live in the page's own storage, each with a copy of its sample if it isn't one of the ten
- `lab/batch2.js`: sounds shaped by hand, added to the voting list. **Add to it, never edit what's there**
- `lab/samples/`: ten very different test sounds, written by `make_samples.py`. Speech is CMU Flite and the rest is synthesised, so nothing needs clearing. They are for testing, not for shipping
- `lab/look/`: the cutting mat and the sheet of paper, as pictures
- `design/harm.dc.html`: the approved design. It only runs on its Claude Design canvas, but every size, colour and position is readable in it. `design/*.png` shows each screen, and `design/fonts/` has the fonts with their licences
- `guide/guide.md`: the user guide. `guide/shots.py` retakes its pictures

## Run it

From `harm/lab/`:

    python3 -m http.server

Then open http://localhost:8000. It needs a server, because browsers won't load samples or workers from a plain file. Votes and presets stay in that browser. The copy on claude.ai keeps its own, and they are not in this repo. Before copying a preset's sample here, make sure it's ours to share: this repo is public.

## Working on it

From `harm/lab/`:

| Run | Proves |
|---|---|
| `node test_engine.js` | Every Type on every sample: nothing broken, silent or too loud |
| `node same.js old-engine.js` | A change left the sound alone, over about 1,100 renders |
| `python3 check.py` | Every control on the page |
| `python3 presets_check.py` | Presets save, delete, come back, and open on another device with their own sample |
| `node bends_cover.js` | What the Bends to judge cover, and that each works on every sample |
| `python3 bends_page.py` | Each of them loads with its own settings, and saved presets survive |
| `python3 async.py` | Quick taps, fast rolls and running without workers |
| `node hoover.js` | Hoover's pitch surges past the note and settles on it |
| `node bends.js` | Bend's pitch lands on the note, or leaves it, as the switch says |
| `node rolls.js` | Where Bend's Roll aims, and that Land or Leave never moves a knob |
| `node oct.js` | Reese, Hoover and Organ land in the octave they should |

The Python checks need Playwright with Chromium. To get an old engine to compare with:

    git show <commit>:harm/lab/engine.js > /tmp/old-engine.js     # pinch/lab/ before the rename

## Old names that stay

The engine still calls itself `PINCH`, and the browser and database still store things under `pinch1`, `pinch1v`, `pinch1p` and `pinchlab`. Renaming those would lose votes and presets.

## Learned the hard way

- Make sounds in a worker. On the page's own thread, one Organ note could freeze everything for seconds.
- Never animate anything with an SVG filter on it. Safari redraws the filter on every frame, and Chrome hides the problem.
- Hearing a sound is not a vote. Nothing counts until someone presses Keep or Bin.
