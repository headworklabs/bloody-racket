# Donk

- `engine/`: the sound, in Blood
  - `patch.blood`: what a hit is made of, the free roll for each type, and Mutate
  - `styles.blood`: the named styles
  - `knobs.blood`: the eight knobs, which show and set real values
  - `voice.blood`: one hit, 8x oversampled
  - `engine.blood`: the live engine the plugin drives
- `plugin/`: the JUCE shell and `donk_check`, a small host that plays the finished VST3
- `prototype/`: the browser version, with the sample batches James voted on
- `lab/`: measuring scripts. `golden.py` proves approved hits still render exactly as they did

## Working on it

From `engine/`:

    blood test --release
    blood build donk.main -o donk.exe && python3 ../lab/golden.py
    blood build . --emit cdylib --emit-header donk.h -o donk-engine.so
    blood build . --target wasm32-unknown-unknown --emit cdylib -o donk.wasm

Approved hits must never change. Give new ideas a new style number, or a new field whose default does nothing.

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
