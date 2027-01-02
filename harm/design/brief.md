# Building Harm: the brief

For the session that builds **Harm Dev**, the real interface, in `harm/ui/`. It follows the same shape as `zap/ui/`. Written 2 January 2027, when James approved the design.

**The design is `harm.dc.html`.** It's version 10 of the canvas. Measure from it, not from the pictures. Where this page and the design disagree, the design wins on looks and this page wins on behaviour.

| | |
|---|---|
| ![Main screen](1-main.png) | ![Tweak open](2-tweak.png) |
| ![Choose a hostage](3-choose-a-hostage.png) | ![A long file](4-long-file.png) |

## Where things stand

| Piece | State |
|---|---|
| The look and layout | **Approved.** Don't redesign it |
| Synth | Sound signed off. Don't change it |
| Bend, Dub | Built in the lab. Still being judged |
| Chop, Loop, Drone | Not built. The design shows all six tabs |
| Built-in samples | None yet. The 70 names in the design are placeholders |
| Harm Lab (`../lab/`) | Has most of this interface working, with real sound. **Start from its code, not from the mock** |

## What to build first

1. Harm Dev with Synth, Bend and Dub, on the ten test sounds. Engines that aren't ready show as faint tabs.
2. What the lab is missing: the long-file strip, history dots that remember the sample, the preset menu, and the built-in sample categories.
3. The remaining engines, each judged in the lab before it comes across.
4. The real samples.
5. The plugin.

## Main screen

- **Opens here, never on the sample screen,** with a voice already loaded and a sound that shows Harm off. The first click must sound great.
- **Hero:** plays while pressed. Letters jump and the red scribble swells with the sound. The scribble is the sound's real waveform. The black label shows the number and the note.
- **Roll, Mutate:** both respect padlocks. Roll leaves Attack, Decay, Sustain and Release alone, except Decay on Synth when it's unlocked.
- **Blue button:** drags a WAV out to the DAW. Dropped on Harm's own sample name, it makes that sound the new sample. While it's being dragged the sample name turns yellow and says "Harm it again". Dropped anywhere else in the window, it does nothing. In the plugin the drag is a real file, so Harm must recognise its own.
- **Save WAV:** asks where to save.
- **Sample name, top right:** opens the sample screen. Shortened if it's long, never reaching the title. Full name on hover.
- **Small die beside it:** same recipe, another sample, picked from the built-in ones and the user's own. Adds a history dot.
- **Presets and +:** as in Donk and Zap. Until the sample padlock exists, a preset keeps the sample you have. *Claude's default, not James's.*
- **Trigger and Gate; Land and Leave** on Bend only. Each Type remembers its own.
- **History:** every dot holds the recipe, the sample and the start point. Changing the sample adds a dot. Moving the start, or turning a knob, updates the one you're on.

## Tweak

- The window stays 560 × 640 and the middle slides sideways in 0.28 seconds.
- Padlocks on the first eight knobs, plus Decay on Synth. Tune starts locked. Always visible.
- Double-click puts a knob back where the roll had it.

## Choose a hostage

- **Order:** sample, start, SAVE.
- **Drop a file anywhere, on either screen.** It opens this screen with the file loaded and selected in Yours. The box is a sign and a browse button.
- **X or Escape** puts back the sample and start you came in with. Anything dropped in stays in Yours.
- **Categories:** Spoken, Sung, Synth, Instrument, Drum, Foley, Animals, Yours. Ten sounds each at launch. Twenty each fits without changing the layout.
- **Yours** has two rows, newest first. *Your files* is anything dropped or browsed for. *Made here* is the sound on the main screen, recent ones from its history, and anything already harmed again.
- **Picking a sample plays it.** So does letting go of the scissors. You hear it **Harmed** unless you switch to Raw.
- **Snap to hits** is on to begin with. Red marks show where the scissors can land.
- **The name strip** always shows the sample in use, in full, whichever category is open.
- **Files over 10 seconds** get a thin strip of the whole file. Drag it for a rough cut, and the big waveform shows 8 seconds for the fine cut. The lab stops reading at 60 seconds. Lift that.
- **Skip silence at the front** of a new file, so the first hit always makes a sound.

## Only pretend in the mock

It makes no sound. Its waveforms are drawn from random numbers, except for files you drop in. Knob ranges are approximate: take the real ones from `../lab/engine.js`.

## Left out on purpose

- Whole-plugin presets, top left. Later.
- A sample padlock. Comes with them.
- Mutate's amount slider.
- Any envelope, LFO or filter picture.

## Watch out for

- **Saved data keeps its old names.** See the README.
- **The lettering must match everywhere.** `cut()` in the lab's `app.js` makes the same cuttings from the same name and number. Use that one.
- **Put the letters on the page once and only move them.** Redrawing them on every hit is what makes tablets stutter.
- **Dragging the scissors must not select the page,** or the drag stalls.
- **Fonts** go inside the plugin, from `fonts/`, with their licences. Cut them down to the letters used: the lettering fonts only ever spell Type names and HARM.

## Done means

- [ ] Every line under "Main screen", "Tweak" and "Choose a hostage" works with real sound
- [ ] It matches the four pictures above, at 560 × 640
- [ ] The house rules checklist passes
- [ ] The engine is untouched: `node same.js` says so
- [ ] Presets made in the lab open in it and sound the same
- [ ] A 3-minute song, a silent start and a very long file name all behave
- [ ] It runs smoothly in Safari on an iPad, as well as in Chrome
- [ ] James has played it
