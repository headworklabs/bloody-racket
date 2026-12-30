# Bloody Racket

A family of synth plugins: **Donk** (drum hits), **Zap** (laser FX), **Brood** (one sample in, a family of variations out), **Swoon** (risers and downers) and **Racket** (the drum machine).

Only Donk exists so far. Sound engines are written in [Blood](https://github.com/anomalyco/blood), pinned to 0.0.28 because it is pre-alpha. The plugin shell is JUCE.

![Donk](donk/ui/design/pocket.png)

## Install Donk on Windows

1. Open the latest green run of **Donk for Windows** under Actions and download **Donk-VST3-Windows**.
2. Unzip it. Copy the whole `Donk.vst3` folder to `C:\Program Files\Common Files\VST3`.
3. In Ableton: Settings, Plug-Ins, Rescan.

`Donk.vst3` is a folder on purpose. The sound engine sits inside it, beside the plugin, so keep it in one piece. The window needs Microsoft's WebView2, which comes with Windows 11.

## Play it

- **Single** plays the engine on screen up and down the keyboard. C3 is the hit as shown.
- **Multi** gives each engine one key: Kick C3, Tom C#3, Donk D3, Snare Eb3, Perc E3, Metal F3, Hat F#3.
- A hit only cuts off the last hit from the same engine.
- Every knob and level can be automated.
- To mix engines on their own tracks, set an audio track's input to Donk, then pick **Kick only**, **Snare only** and so on. The main output always carries everything, so turn that down.
- Dragged hits, saved hits and your presets live in `Documents\Bloody Racket\Donk`.

See [donk/README.md](donk/README.md) for how it is built, and [docs/house-rules.md](docs/house-rules.md) for how every synth in the family should look and behave.
