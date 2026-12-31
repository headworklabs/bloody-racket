# Zap

- `engine/`: the sound, in Blood
  - `recipes.blood`: what every Type is made of. **Written by `lab/tables.js`, not by hand**
  - `patch.blood`: turns a sound's few saved numbers into everything the voice needs
  - `voice.blood`: one sound, made at about 176 kHz whatever the project's rate
  - `engine.blood`: the live rack the plugin drives, six engines at once
- `ui/`: the window, one page that runs inside the plugin and in a browser
  - `src/engine.js`: the engine every sound was first made and voted on with. The page still uses it to roll, to place knobs and to draw the streak. **It is the reference: change a recipe here first**
  - `src/app.js` owns the state: rolling, mutating, history, presets, locks, Trigger and Gate, Tail
  - `src/host-plugin.js` and `src/host-web.js` play the sound, in the plugin and in a browser
  - `src/presets.js`: the 176 factory presets, which are the sounds James kept. Each is engine, type, seed, recipe version
  - `check.py` presses every control
- `plugin/`: the JUCE shell, `zap_check` (a small host that plays the finished VST3) and `zap_abuse`
- `lab/`: tests and measuring scripts. `heard.json` lists every sound James has listened to

## Working on it

After changing a recipe, from `zap/`:

    node lab/tables.js > engine/recipes.blood
    node lab/tables.js dials > plugin/src/Dials.h

From `engine/`:

    blood test --release
    blood build . --emit cdylib --emit-header zap.h -o zap-engine.so
    python3 ../lab/golden.py zap-engine.so
    python3 ../lab/compare.py zap-engine.so 1500
    python3 ../lab/speed.py zap-engine.so

Then, from `ui/`:

    python3 build.py && python3 check.py

`dist/dev.html` opens in any browser, with a keyboard, a beat and a delay to try it on. `dist/zap.html` goes inside the plugin, so build it before the plugin.

**A recipe is never edited once anyone has heard it.** A new idea gets a new version number, and every saved sound carries the version it was made with. There are four so far.

## Two engines, one sound

The page's engine and the plugin's are separate programs, so `compare.py` plays both. Over every sound James has heard and 1,500 random ones, what is left after taking one from the other is typically 140 dB down. About 1 in 50 sits on a rounding knife edge, where the waves drift apart but sound the same; those are compared by pitch and strength instead.

At 44.1 kHz the plugin matches the page. At other rates it is the same sound, but noise falls differently.

## How loud each sound is

Every sound plays as loud as the next. That needs measuring, and metal needs its peaks known before it starts, so `zap_measure` plays each sound silently at five pitches and four strengths. The one that matters most, C3 at full strength, is ready before the sound is. A quiet thread fills in the rest.

## What every build has to pass

| Test | Proves |
|---|---|
| `lab/golden.py` | Every heard sound is the same to the last bit as when 0.1 shipped |
| `lab/compare.py` | The plugin sounds like the page |
| `lab/torture.py` | Tens of thousands of random sounds: none refused, silent, endless or out of control |
| `lab/projects/` | Projects saved by older versions open and sound identical. **Add a folder for every release people use** |
| `zap_check` | Notes, velocity, Trigger and Gate, Tail, levels, outputs, saving, and a limit on processor use |
| `zap_abuse` | Ten copies pulled about at once. On Linux it runs with sanitizers for races, bad memory and blocking calls |
| `ui/check.py` | Every control on the page |
| `plugin/hands.ps1` | A real mouse on real Windows: rolling, dragging out, saving, keyboard focus |
| pluginval, strictness 10 | What DAWs expect of a VST3 |

Everything under "Things that bite" in [Donk's README](../donk/README.md) applies here too. One more: **anything the quiet thread worked out must be thrown away if the sound or the sample rate changed meanwhile.** `Slot::version` is how it knows.

## Processor use

About 1.3% of one core while a sound plays, 3 to 5% for layered ones (Swarm, stacked Arps) and 8% for a Metal wire. Nothing when silent.

## Types

Types are saved by number, and shown in the order in `ORDER`.

| Engine | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 Zap | Snap | Pew | Acid | Metal | Static |
| 1 Zip | Flick | Yank | Acid | Metal | Static |
| 2 Laser | Blaster | Raygun | Overload | Meltdown | Swarm |
| 3 Chirp | Bird | Drip | Sulk | Croak | Rubber |
| 4 Beep | Pip | Sheffield | Chip | Alarm | Dial |
| 5 Arp | Coin | Ladder | Tumble | Mainframe | Dread |
