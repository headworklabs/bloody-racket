# House rules

How a Bloody Racket synth looks, behaves and talks. First written from Donk, on 30 December 2026. Rewritten on 2 January 2027 from **Harm**, which is now the pattern for the whole family.

**The idea:** same bones, different skin. Someone who knows one should be able to use the next straight away, and still see at a glance that it's a different animal.

**These rules follow the design work. They don't lead it.** They exist so that "make a new synth" starts in the right place. When a design breaks a rule and looks better for it, change the rule here and say why.

Donk and Zap were built before this version and don't match all of it yet. [Section 9](#9-where-donk-and-zap-still-differ) lists what's different.

This is about how a synth looks and behaves. For whether an instrument, engine or Type is worth making at all, see [What we make](what-we-make.md): opinionated and useful, and the four tests.

| Same in every synth | Each synth's own |
|---|---|
| Window size, layout, and what sits where | A world to live in (a film, a comic, a crime) |
| Order of importance | Colours |
| Simple first, detail in a drawer | Title lettering |
| How Roll, Mutate, history, presets, locks and knobs behave | The signature effect on the main button |
| Sizes, spacing and text sizes | Shape and background of the main button |
| Wording | Icon drawing style |

## 1. Principles

1. **One or two clicks to 80% of the value.** Open it, hit the button, roll, done. Nobody should need a knob to get a good sound.
2. **The other 20% is there, but folded away.** Fine control lives in a drawer that starts closed.
3. **One hero.** Every synth has one big button in the dead centre that plays the sound. Everything else is quieter than it.
4. **Do one job.** No loop or sequencer inside a synth. It takes MIDI and makes the sound. Sequencing belongs to Racket.
5. **Say what's true.** Knobs show the sound's real settings in real units (ms, semitones, notes), not offsets from a hidden value.
6. **Nothing gets lost.** Rolls go into history, good ones into presets, locked knobs stay put, and cancelling puts back exactly what you had.
7. **No fiddling.** If a value matters, there's an easy way to hit it exactly.
8. **Minimal by default, depth on request.** Show only what helps someone get a good sound. Anything more technical earns its place, and goes in the drill-down. Donk has no envelope, LFO or filter displays at all, and leaving them out is part of its charm. Another synth may need them: a laser lives or dies by its sweep. Decide it per synth.

## 2. Layout

**Everything hangs on one line down the middle.** Top to bottom:

1. **Header.** The title is dead centre, with air around it. The top right holds what the synth is working on: the sample in Harm, the mode switch in Donk and Zap. The top left is kept for whole-plugin presets, which come later.
2. **Main choice** as six tabs or so (the Engine). A full-width line runs beneath, and the active tab sits on it.
3. **Second choice** directly under the line (the Type). The two rows read as one table.
4. **One row of small, quiet controls:** presets and save, Trigger and Gate, and anything only one engine needs.
5. **The hero button**, the biggest thing in the window.
   - Left: make something new. Roll on top, Mutate beneath.
   - Right: take it away. Drag out on top, Save WAV beneath.
6. **History**, on its own, under the hero.
7. **The Tweak drawer** along the bottom. Closed, it shows `hĕd′wûrk″` at the far left and **TWEAK** with its arrow at the far right, and nothing else.

The arrow points the way the drawer will move: up when it's closed, down when it's open.

### With Tweak open

The window stays the same size, and the middle turns sideways:

- **Left:** the four round buttons, two by two.
- **Middle:** the hero, a bit smaller.
- **Right:** the quiet controls in a stack, with history under them.

Every piece slides to its new place in 0.28 seconds. With reduced motion on, it jumps.

**Why:** you read it in the order you use it: pick, hit, change, keep, fine-tune. Stacking everything under the hero squashed it as soon as the drawer opened. Going sideways keeps it big.

### A second screen

Only when a job needs the whole window, as choosing a sample does in Harm.

- It covers the main screen and runs top to bottom in the order you do it, ending in one big button.
- It has a clear X at the top right. Cancelling puts back what you had. Escape does the same.
- The synth never opens on it. It opens on the main screen, with something good already loaded.

## 3. Order of importance

Weight comes from fill, not from size alone. Each level gets one treatment, and no level borrows from the one above.

| Level | What | Treatment | In Harm |
|---|---|---|---|
| 1 | Hero button | The brightest thing on screen, and the biggest | Ransom note on torn paper |
| 2 | Active main choice, the four round buttons | Solid, full colour | Red scrap, coloured cuttings |
| 3 | Active second choice, the chosen side of a switch | Solid, no colour | Cream |
| 4 | Presets, switches, sample name | Small and dark, one step off the background | `#353130` |
| 5 | Anything not chosen | Plain text, no box | Cream text |
| 6 | History, empty slots, open padlocks | Faint | Greys |

- **Keep the strongest contrast for the main event.** If two things compete, make the less used one quieter. Don't make the other one louder.
- **Same job, same look.**
- **Big and obvious is for the things you press all the time.** Everything else can be half the size.

## 4. Controls

**Roll and Mutate**
- Icons only. The name appears on hover.
- Roll makes a new sound within the current choices. Mutate makes a cousin of the current sound: the same thing, a bit different. Its icon is a dotted ring that turns into an arrow.
- Both respect locks. Mutate never changes the tuning.
- Mutate starts from the sound on screen, so you can walk it somewhere one step at a time.
- Mutate has no amount slider in new synths. Donk and Zap have one.

**History**
- Six dots on a line, newest on the left. Older ones move right, fade, and drop off the end. A slightly bigger dot marks where you are.
- Empty slots are faint but visible, so you can see there's room.
- Each main choice keeps its own history.
- **A dot is a whole sound,** sample and start point included. Going back always gives you exactly what you heard.
- Clicking an old dot plays it and doesn't reorder the row. Turning a knob changes the current dot and doesn't add one.

**Presets**
- A small select, listing presets for the current main choice, grouped by second choice.
- The user's own go first, under "Yours". Saving is the + beside it, and a second click takes it out again.
- The list stays open while you try presets, and trying several fills one history dot, not six.

**Knobs**
- Show the name and the real value beside the knob, always.
- A small tick marks where the roll put it. Double-click goes back there.
- **Every knob that Roll can move has a padlock.** It's faint when open and bright when locked, and always visible, because an iPad has no hover. Tuning starts locked where the note is the point (all of Donk and Harm, and Zap's Chirp, Beep and Arp). It starts unlocked where the sweep is (Zap, Zip, Laser).

**Sliders**
- Full width, one line each, all the same length. Name on the left, value on the right.
- Level moves in 0.5 dB steps. Shift and drag, the arrow keys or the mouse wheel move 0.1 dB. Double-click goes to 0. No − and + buttons.

**Attack, Decay, Sustain, Release**
- One row of knobs, in that order, under those names. If people will reach for a control they already know, don't rename it, hide it or scatter it.
- Roll and Mutate leave them alone. The one exception is Decay where it sets how long the sound is, as on Harm's Synth, and then it gets a padlock.

**Trigger and Gate** (only for synths whose sounds last long enough to let go of)
- Trigger always plays to the end. Gate stops when you let go.
- Roll and Mutate never touch Gate, Release or Level.
- In Harm, each Type remembers its own Gate and Release.

**A switch only one engine needs** (Harm's Land and Leave)
- It joins the same row, appears only for that engine, and is saved with the sound.

**Switches**
- The chosen side is a filled pill. It has to be obvious at a glance which side is on. A lone on or off gets a tick box.

**Names on hover**
- The round buttons have no words, so each shows its name after a quarter of a second, in the synth's own lettering.

**Dropping files and dragging out**
- A synth that takes audio takes it anywhere on the window, on any screen. A dashed box says so, but it's only a sign.
- Dragging out is always a real WAV.

**Mode switch and keys** (Donk and Zap)
- **Single:** the chosen sound, played up and down the keyboard. C3 plays it as shown.
- **Multi:** one key per main choice, starting at C3, with no pitching. The key names appear on the tabs.
- Main choices run low to high, from kick to hat, so the order on screen matches the keyboard.
- A sound only cuts itself off, never its neighbours.

## 5. Shape, size and type

**Window:** 560 × 640, frame included. Our first two were 660 × 760, which looked huge beside other plugins. At this size two of them stack on a 1440 screen.

**Corners:** completely square, fully round, or cut by hand if that's the synth's world. Never a soft rounded corner.

**Frame:** 8 pixels in a dark colour around the whole window, joining the drawer at the bottom. It makes the window feel like an object, not a web page.

**Sizes**, in pixels, from Harm:

| Part | Tweak closed | Tweak open |
|---|---|---|
| Hero button | 262 | 220 |
| Round buttons | 58 | 52 |
| Drawer | 38 | 220 |
| History dots, and the one you're on | 8 and 16 | 8 and 14 |
| Gap between history dots | 20 | 12 |

| Part | Size |
|---|---|
| Side padding | 18 |
| Header | 44, with 18 above and 16 below |
| Tabs | 40 high, with a 3 line beneath |
| Second choice | 28 high |
| Quiet controls | 25 high, 112 to 118 wide |
| Knobs | 34, four across, three rows |
| Sliders | 20 high, 14 handle |

Exact positions are in `harm/design/harm.dc.html`. Measure there, not from a picture.

| Text | Size |
|---|---|
| Tabs | 16, heaviest weight |
| TWEAK | 18, heaviest weight |
| Second choice | 14 |
| Quiet controls | 12, medium weight |
| The drawer | 10. It's the fiddly part, and only there |

**Typefaces:** one does the work. Others are for lettering only: the title, the hero, and small labels that belong to the synth's world. Every font ships with its licence.

**Centring small text:** measure it, don't trust it. Many typefaces sit a pixel high. Use odd heights for 9-pixel capitals, and keep everything on whole pixels.

**Readability:** aim for a contrast of at least 4.5 to 1 for text. History, empty slots, open padlocks and engines that aren't built yet are allowed to be faint.

**Icons:** drawn for the synth, never from a stock set. They must read at 30 pixels. If an icon looks like something from an office app, redraw it. Mutate was briefly an org chart.

## 6. Words

- One name per thing, everywhere. Donk says **Engine** (Kick, Snare) and **Type** (Tonal, Rim).
- **Never repeat a name inside one main choice**, including any menu nested in it. The same name in two of them is fine when it means the same thing: Zap and Zip both have Acid, Metal and Static.
- Short, plain, physical words: Bite, Ring, Dirt, Clang. No engineering terms on the front panel.
- Hits are named by main choice and a short number, with a letter for each mutation: Snare 117, Snare 117b. Long names shrink to fit the button.
- A label says what happens when you press it. Jokes are welcome, as long as a stranger still knows what the button does.
- Plugin titles are one word, in capitals on the panel. Plain letters in file and plugin names.

## 7. Giving a synth its own skin

Decide these before drawing anything:

1. **The world.** One clear reference. Borrow its mood, texture and energy, never its artwork, logos or characters.
2. **The palette.** Fill in the six levels in section 3.
3. **The signature.** One effect on the hero button that reacts to the sound, and is still when the sound is.
4. **The lettering** for the title.
5. **The icons**, redrawn in the synth's own hand.

One signature per synth. Don't reuse another synth's. Nothing on the front panel may look like a measuring instrument.

### Donk

- **World:** the film *Upgrade*. Dark, bodily, mechanical.
- **Palette:** background `#e8391d`, darkest `#160d0b`, brightest `#f6ecdc`, deeper shade `#9c2210`, faded `#cf3219`.
- **Background:** blurred red curtain folds behind the button.
- **Signature:** the left edge of the white disc tears sideways like a glitching picture. It tears harder when hit, and more Dirt means more tear. The hit's real waveform runs around the disc, and a red trace follows the sound as it plays.
- **Icons:** hard blocks and sharp corners. Mutate is a block cut into shifted slices, echoing the tear.

### Zap

- **World:** classic comic-book fight words. Loud, silly, printed on cheap paper.
- **Palette:** background `#2f8ffb`, darkest `#0b0b0d`, brightest `#ffe01c`, deeper shade `#1463c9`, with `#d9121b` red for the two buttons that make something new. White is the paper.
- **Background:** sun rays from behind the hero, and printed dots that thicken towards the corners.
- **Hero:** a jagged yellow burst that shouts the Type (PEW!), with a caption box beneath for the number and note. Each engine has its own burst, and it never changes with the sound.
- **Signature:** the red streak across the burst. It is the only thing that shows the sound: left to right is time, height is pitch, thickness is loudness. It lights up as the sound plays, and the burst jumps as hard as it was hit.
- **Lettering:** Bangers, tilted, with a hard black shadow.
- **Icons:** thick black outlines, flat colour, slightly crooked.

### Harm

- **World:** a ransom note, made on a cutting mat. The victim is always the audio, never a person.
- **Palette:** ink `#131213`, frame `#262221`, quiet `#353130`, cream `#f6efdc`, red `#d81f17`, yellow `#ffd21f`, blue `#3aa6d0`, pink `#ff6aa4`.
- **Background:** a faint grey cutting mat under static, fading out behind the tabs.
- **Hero:** a torn, folded sheet of paper with the Type's name cut out of eight different newspapers. The same name and number always make the same cuttings. "We have your audio." is typed across the top, and a black label carries the number and note.
- **Signature:** on a hit the letters jump, and the red pen scribble beneath them swells. The scribble is the sound's real waveform.
- **Lettering:** the title is four cuttings. Libre Franklin does the work, Special Elite is the typewriter, and Abril Fatface is for "Choose a hostage".
- **Icons:** blunt black shapes on hand-cut coloured scraps.
- **Chosen things** are scraps of paper, cut slightly differently each time.
- **Second screen:** Choose a hostage. The start point is a pair of scissors.

## 8. Check before calling a design finished

- [ ] Squint at it. Is the hero the first thing you see?
- [ ] Can a new user get a good sound in two clicks?
- [ ] Does it open on the main screen, with something good loaded?
- [ ] Does everything hang on the centre line?
- [ ] Is there exactly one solid tab at the top?
- [ ] Is every name used only once inside each main choice?
- [ ] Do the longest names fit, with the drawer open and closed? Try a long file name too.
- [ ] Does a locked knob survive ten rolls?
- [ ] Does every history dot bring back exactly what you heard?
- [ ] Does the signature react to the sound, and stop when the sound stops?
- [ ] Could you tell which synth it is from a thumbnail?
- [ ] Could a Donk user find everything without being told?

## 9. Where Donk and Zap still differ

Both work and both are signed off, so nothing here is urgent. Bring them in line together, and keep their worlds as they are.

| | Donk and Zap today | The rule now |
|---|---|---|
| Window | 660 × 760, frame 10 | 560 × 640, frame 8 |
| Title | Left | Centre |
| Presets | Beside the history, 42 high | In the quiet row above the hero, 25 high |
| Trigger and Gate (Zap) | Under the hero | In the quiet row above the hero |
| History | On the left | On the centre line, and quieter |
| Drawer, closed | One-line summary of the sound | `hĕd′wûrk″` and TWEAK only |
| Drawer, open | Hero shrinks, everything stays stacked | The middle turns sideways |
| Padlocks | On hover | Always visible |
| Mutate | Unclear icon, amount slider on hover | Dotted ring and arrow, no slider |
| Level | − and + buttons | Shift and drag |
| Release (Zap) | Called Tail | Called Release |
