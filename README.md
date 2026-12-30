# Bloody Racket

A family of synth plugins: **Donk** (drum hits), **Zap** (laser FX), **Brood** (one sample in, a family of variations out), **Swoon** (risers and downers) and **Racket** (the drum machine).

Only Donk exists so far. Sound engines are written in [Blood](https://github.com/anomalyco/blood), pinned to 0.0.28 because it is pre-alpha. The plugin shell is JUCE.

## Install Donk on Windows

1. Open the latest green run of **Donk for Windows** under Actions and download **Donk-VST3-Windows**.
2. Unzip it. Copy the whole `Donk.vst3` folder to `C:\Program Files\Common Files\VST3`.
3. In Ableton: Settings, Plug-Ins, Rescan.

`Donk.vst3` is a folder on purpose. The sound engine sits inside it, beside the plugin, so keep it in one piece.

C3 plays the hit as shown. Other notes play it higher or lower.

See [donk/README.md](donk/README.md) for how it is built, and [docs/house-rules.md](docs/house-rules.md) for how every synth in the family should look and behave.
