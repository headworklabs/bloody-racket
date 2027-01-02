# Bloody Racket

**Simple and effective tools to inspire and finish your tracks.**

A family of synth plugins: **Donk** (drum hits), **Zap** (laser FX), **Harm** (a sampler that turns one sound into something else), **Brood** (one sample in, a family of variations out), **Swoon** (risers and downers) and **Racket** (the drum machine).

Donk and Zap exist so far, and Harm is a playable [lab](harm/README.md) with an approved [design](harm/design/brief.md). Sound engines are written in [Blood](https://github.com/anomalyco/blood), pinned to 0.0.28 because it is pre-alpha. The plugin shell is JUCE.

| Donk | Zap | Harm |
|---|---|---|
| ![Donk](donk/ui/design/pocket.png) | ![Zap](zap/ui/design/zap.png) | ![Harm](harm/design/1-main.png) |

## Install on Windows

1. Open the latest green run of **Donk for Windows** or **Zap for Windows** under Actions and download **Donk-VST3-Windows** or **Zap-VST3-Windows**.
2. Unzip it. Copy the whole `Donk.vst3` or `Zap.vst3` folder to `C:\Program Files\Common Files\VST3`.
3. In Ableton: Settings, Plug-Ins, Rescan.

Each is a folder on purpose. The sound engine sits inside it, beside the plugin, so keep it in one piece. The windows need Microsoft's WebView2, which comes with Windows 11.

## Play Donk

- **Single** plays the engine on screen up and down the keyboard. C3 is the hit as shown.
- **Multi** gives each engine one key: Kick C3, Tom C#3, Donk D3, Snare Eb3, Perc E3, Metal F3, Hat F#3.
- A hit only cuts off the last hit from the same engine.
- Every knob and level can be automated.
- To mix engines on their own tracks, set an audio track's input to Donk, then pick **Kick only**, **Snare only** and so on. The main output always carries everything, so turn that down.
- Dragged hits, saved hits and your presets live in `Documents\Bloody Racket\Donk`.

## Play Zap

Six engines: **Zap** (falls), **Zip** (rises), **Laser** (repeats), **Chirp**, **Beep** and **Arp**. Each has five Types.

- **Single** plays the engine on screen up and down the keyboard. C3 is the sound as shown.
- **Multi** gives each engine one key: Zap C3, Zip C#3, Laser D3, Chirp Eb3, Beep E3, Arp F3.
- **Trigger** always plays to the end. **Gate** stops when you let go. Each engine has its own switch, and its own **Tail** for each.
- A softer hit is quieter and a little duller.
- Everything can be automated, and each engine can go to a track of its own, as in Donk.
- Dragged sounds, saved sounds and your presets live in `Documents\Bloody Racket\Zap`.

See [donk/README.md](donk/README.md) and [zap/README.md](zap/README.md) for how they are built, [docs/house-rules.md](docs/house-rules.md) for how every synth in the family should look and behave, and [docs/what-we-make.md](docs/what-we-make.md) for what makes one worth building. Agents start at [AGENTS.md](AGENTS.md).
