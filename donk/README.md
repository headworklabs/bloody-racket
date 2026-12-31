# Donk

- `engine/`: the sound, in Blood
  - `patch.blood`: what a hit is made of, the free roll for each type, and Mutate
  - `styles.blood`: the named styles
  - `knobs.blood`: the eight knobs, which show and set real values
  - `voice.blood`: one hit, 8x oversampled
  - `engine.blood`: the live kit the plugin drives, seven drums at once
- `ui/`: the window, one page that runs inside the plugin and in a browser
  - `src/app.js` owns the state: rolling, mutating, history, presets, locks
  - `src/host-plugin.js` and `src/host-web.js` play the sound, in the plugin and in a browser
  - `src/presets.json`: the factory presets, which are the hits James kept. Each is type, style, seed, note
  - `design/`: the design it was built from, and what it looks like now
  - `check.py` presses every control
- `plugin/`: the JUCE shell and `donk_check`, a small host that plays the finished VST3
- `prototype/`: the first browser version, now the lab, with the sample batches James voted on
- `lab/`: measuring scripts. `golden.py` proves approved hits still render exactly as they did

## Working on it

From `engine/`:

    blood test --release
    blood build donk.main -o donk.exe && python3 ../lab/golden.py
    blood build . --emit cdylib --emit-header donk.h -o donk-engine.so
    blood build . --target wasm32-unknown-unknown --emit cdylib -o donk.wasm

Then, from `ui/`:

    python3 build.py && python3 check.py

`dist/dev.html` opens in any browser, with a keyboard and a beat to try it on. `dist/donk.html` goes inside the plugin, so build it before the plugin.

Approved hits must never change. Give new ideas a new style number, or a new field whose default does nothing.

## How the window and the sound share the work

The page decides what a hit is. The plugin plays it. After every roll the page sends its whole state as JSON; the plugin saves that with the project and reads out the current hit of each engine. The knobs are ordinary plugin parameters, so automation works with the window shut, and they win over the saved JSON when a project opens.

Mutations stack: a hit is a seed plus a list of mutations, so the same few numbers always give the same sound.

## What every build has to pass

| Test | Proves |
|---|---|
| `lab/golden.py` | The 260 approved hits are the same to the last bit |
| `lab/torture.py` | Hundreds of thousands of random hits: none refused, silent, endless or out of control |
| `lab/projects/` | Projects saved by older versions open and sound identical. **Add a folder for every release people use** |
| `donk_check` | Notes, velocity, levels, outputs, saving, and a limit on processor use |
| `donk_abuse` | Ten copies pulled about at once. On Linux it runs with sanitizers for races, bad memory and blocking calls |
| `ui/check.py` | Every control on the page |
| `plugin/hands.ps1` | A real mouse on real Windows: rolling, dragging out, saving, keyboard focus |
| pluginval, strictness 10 | What DAWs expect of a VST3 |

## Things that bite

- **Never unload the engine.** Blood 0.0.28 registers a per-thread clean-up on Windows and leaves it behind when the library unloads. The next thread to end crashes the DAW. `Engine.h` keeps it loaded.
- **Do slow work on the shared helper thread** (`Leveller`), not the message thread. The DAW draws its own window there, so ten busy Donks would slow all of it.
- **Never free the engine while audio runs.** A replacement waits in `spare` and the audio thread swaps it in.
- **Keep the page plain ASCII.** Web views disagree about encodings. `build.py` refuses anything else.
- **Turn on flush-to-zero before calling the engine.** Dying tails are two to three times slower without it.

## Types and styles

| Engine type | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| 0 Donk | Bounce | Hollow | Rubber | Metallic | Dirty | |
| 1 Tom | Simmons | Deep | Ring-mod | Noisy | Tuned pair | |
| 2 Perc | Block | Ping | Zap | Ring-mod | Crushed | Pluck |
| 3 Snare | (old Garage ping) | Rim | Clap | Noisy | Two-tone | Tonal |
| 4 Metal | Trash crash | Gong | Ride | Cowbell | Shimmer | |
| 6 Kick | Sub | Punch | Electro | Hard | Broken | |

Style 9 is the free roll. Type 5 is Hat: its style comes from the seed (`donk_hat_style`), as does the kind of Tonal snare (`donk_tonal_kind`).
