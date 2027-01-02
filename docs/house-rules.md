# House rules

How a Bloody Racket synth looks, behaves and talks. Written 30 December 2026, from designing Donk. Updated the next day, after Zap. Given a light touch on 2 January 2027 for Pinch, ahead of a proper update once the interfaces of all three have been gone over together.

**The idea:** same bones, different skin. Someone who knows Donk should be able to use Zap straight away, and still see at a glance that it's a different animal.

This is about how a synth looks and behaves. For whether an instrument, engine or Type is worth making at all, see [What we make](what-we-make.md): opinionated and useful, and the four tests.

| Same in every synth | Each synth's own |
|---|---|
| Layout, and what sits where | A world to live in (a film, a comic, a place) |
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
6. **Nothing gets lost.** Rolls go into history, good ones into presets, and locked knobs stay put.
7. **No fiddling.** If a value matters, there's an easy way to hit it exactly.
8. **Minimal by default, depth on request.** Show only what helps someone get a good sound. Anything more technical earns its place, and goes in the drill-down. Donk has no envelope, LFO or filter displays at all, and leaving them out is part of its charm. Another synth may need them: a laser lives or dies by its sweep. Decide it per synth.

## 2. Layout

Top to bottom, in this order:

1. **Title** on the left, **mode switch** on the right.
2. **Main choice** as tabs (the Engine). A full-width line runs beneath, and the active tab sits on it.
3. **Second choice** directly under the line (the Type).
   - A synth may join these two rows into one ruled table, as Zap does. Same order, same places.
4. **The hero button**, dead centre, with room around it.
   - Left: make something new. Roll on top, Mutate beneath.
   - Right: take it away. Drag into the project on top, Save As beneath.
5. **History** on the left, **preset select** and **save** on the right.
6. **The Tweak drawer** along the bottom. Closed, it shows a one-line summary of the sound. Open, it shows the knobs, four across and two down, with Level at full width beneath them.

The arrow points the way the drawer will move: up when it's closed, down when it's open.

When the drawer opens, the window stays the same size. The hero and its side buttons shrink to make room. (Pinch breaks this for now: its extra rows make the window about 120 pixels taller.)

**Why:** you read it in the order you use it: pick, hit, change, keep, fine-tune. The tab line is there because without it the two rows of choices looked like loose words floating on the background.

## 3. Order of importance

Weight comes from fill, not from size alone. Each level gets one treatment, and no level borrows from the one above.

| Level | What | Treatment | In Donk |
|---|---|---|---|
| 1 | Hero button | The brightest thing on screen, and the biggest | White disc |
| 2 | Active main choice, side buttons, the drawer | Solid darkest colour | Black |
| 3 | Active second choice, mode switch, preset select | Deeper shade of the background | Dark red |
| 4 | Anything not chosen | Plain text, no box | Black text on red |
| 5 | Empty or unused | A faint shade of the background | Faded red |

- **Keep the strongest contrast for the main event.** The mode switch started out black and white, and it pulled the eye off the button.
- **Same job, same look.** The active Type and the active mode look identical because they do the same kind of work.
- If two boxes compete, make the less used one quieter. Don't make the other one louder.

## 4. Controls

**Roll and Mutate**
- Icons only, no words. The name appears on hover.
- Roll makes a new sound within the current choices. Mutate makes a cousin of the current sound.
- Both respect locks. Mutate never changes the tuning.
- Mutate starts from the sound on screen, so you can walk it somewhere one step at a time.
- Hovering over Mutate shows a slider for how far it goes.

**History**
- Six dots on a line, newest on the left. Older ones move right and drop off the end.
- Empty slots are faint but visible, so you can see there's room.
- Each main choice keeps its own history.
- Clicking an old dot plays it and doesn't reorder the row. Turning a knob changes the current dot and doesn't add one.

**Presets**
- A fully rounded select, listing presets for the current main choice, grouped by second choice.
- The user's own go first, under "Yours". Saving is one click beside it, and a second click takes it out again.
- The list stays open while you try presets, and trying several fills one history dot, not six.
- Presets for the whole plugin come later, and go at the very top beside the title.

**Knobs**
- Show the name and the real value beside the knob, always.
- A small tick marks where the roll put it. Double-click goes back there.
- Each knob has a padlock. It shows on hover, and stays visible when locked. Tuning starts locked where the note is the point (all of Donk, and Zap's Chirp, Beep and Arp). It starts unlocked where the sweep is (Zap, Zip, Laser).

**Level**
- One per main choice, across the full width of the drawer.
- Dragging moves in 0.5 dB steps. The − and + buttons move exactly 0.1 dB. Double-click goes to 0.
- Pinch has no − and +. Shift and drag, the arrow keys or the mouse wheel move 0.1 dB instead. Donk and Zap may follow.

**Sliders** (Pinch)
- Echo, Timing and Level are three full-width sliders of equal width. Name on the left, value on the right.

**Attack, Decay, Sustain, Release** (Pinch)
- One row of knobs, in that order, under those names. If people will reach for a control they already know, don't rename it, hide it or scatter it.

**Trigger and Gate** (only for synths whose sounds last long enough to let go of)
- A switch directly under the hero, because it changes what the hero does. Each main choice has its own.
- Trigger always plays to the end. Gate stops when you let go. Trigger is where everything starts.
- **Tail** sits above Level in the drawer, in ms. Each of the two keeps its own: Trigger starts at Hard, Gate at 120 ms.
- Roll and Mutate never touch Gate, Tail or Level.
- In Pinch, Tail is called **Release**, and each Type remembers its own Gate and Release, not each engine. Zap still says Tail.

**Land and Leave** (Pinch's Bend only)
- A second switch beside Trigger and Gate. Land arrives on the note, Leave starts on it and goes. It sits there because it changes what the hero does, and what Gate means.
- It's saved with the sound. Each second choice remembers its own, and Roll and Mutate never touch it.

**Switches**
- The chosen side is a filled pill floating on a light track. It has to be obvious at a glance which side is on.

**Mode switch and keys**
- **Single:** the chosen sound, played up and down the keyboard. C3 plays it as shown.
- **Multi:** one key per main choice, starting at C3, with no pitching. The key names appear on the tabs.
- Main choices run low to high, from kick to hat, so the order on screen matches the keyboard.
- A sound only cuts itself off, never its neighbours.

## 5. Shape, size and type

**Corners:** completely square or fully round. Nothing in between. Things you press on their own are round (buttons, pills, dots). Things that hold or join up are square (tabs, menus, the drawer, padlocks).

**Frame:** a thick border in the darkest colour around the whole window, joining the drawer at the bottom. It makes the window feel like an object, not a web page.

**Sizes**, from Donk's final design, in pixels:

| Part | Size |
|---|---|
| Window | 660 × 760, including the frame |
| Frame | 10 |
| Side padding | 22 |
| Hero button | 330 with the drawer closed, 200 open |
| Side buttons | 70 closed, 58 open |
| Tabs | 48 high, with a 3 line beneath |
| Second choice | 34 high |
| Preset select | 42 high |
| Closed drawer | 50 high |
| Knobs | 48 |
| Gap between knobs | 14 |

**Text:** one typeface does the work. A second is allowed for lettering only: the title, the tabs and the hero. Donk uses Archivo throughout. Zap uses Barlow Semi Condensed, with Bangers for lettering. Pinch uses Work Sans, with Bowlby One for lettering.

| Text | Size |
|---|---|
| Title | 36, all capitals |
| Name on the hero button | 29 |
| Tabs, drawer title | 17 |
| Everything else | 15 |
| Smallest allowed | 13 |

**Readability:** aim for a contrast of at least 4.5 to 1 for text. Donk's one exception is the inactive side of the mode switch, at 3.8.

**Icons:** drawn for the synth, never from a stock set. They must read at 30 pixels, and use one accent colour at most. If an icon looks like something from an office app, redraw it. Mutate was briefly an org chart.

## 6. Words

- One name per thing, everywhere. Donk says **Engine** (Kick, Snare) and **Type** (Tonal, Rim).
- **Never repeat a name inside one main choice**, including any menu nested in it. The same name in two of them is fine when it means the same thing: Zap and Zip both have Acid, Metal and Static.
- Short, plain, physical words: Bite, Ring, Dirt, Clang. No engineering terms on the front panel.
- Hits are named by main choice and a short number, with a letter for each mutation: Snare 117, Snare 117b. Long names shrink to fit the button.
- Plugin titles are one word, in capitals on the panel. Plain letters in file and plugin names.

## 7. Giving a synth its own skin

Decide these before drawing anything:

1. **The world.** One clear reference. Borrow its mood, texture and energy, never its artwork, logos or characters.
2. **The palette.** One loud background colour, one darkest colour, one brightest colour, and a deeper shade of the background. Then fill in the five levels in section 3.
3. **The signature.** One effect on the hero button that reacts to the sound, and is still when the sound is.
4. **The lettering** for the title.
5. **The icons**, redrawn in the synth's own hand.

One signature per synth. Don't reuse another synth's.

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

### Pinch

Not final. This is how the lab looks today.

- **World:** a pop-art print studio. The same picture printed again and again in clashing flat inks, slightly out of line. No outlines, dots or fight words, so it stays well away from Zap.
- **Palette:** darkest `#21102e`, brightest `#fffaf0`. Every engine reprints the whole window in its own inks: pink `#ff4f9a` for Synth, violet `#a98bff` for Bend, teal `#1fbfae` for Dub. This breaks the one-palette rule on purpose.
- **Background:** faint rows of framed portraits.
- **Hero:** a cheap pop-art Mona Lisa in a cartoon gold frame. A brass plate carries the Type, number and note.
- **Signature:** hit her and she looks shocked, the inks slip and the frame rocks. The hills behind her are the sound's waveform, and light up as it plays.
- **Lettering:** Bowlby One, with a flat offset shadow.
- **Icons:** flat overlapping shapes in two or three inks, no outlines.
- **Extra screen:** a dark overlay for choosing the sample and its start, closed with DONE.

## 8. Check before calling a design finished

- [ ] Squint at it. Is the hero the first thing you see?
- [ ] Can a new user get a good sound in two clicks?
- [ ] Is there exactly one solid dark tab at the top?
- [ ] Are all corners square or fully round?
- [ ] Is every name used only once inside each main choice?
- [ ] Do the longest names fit, with the drawer open and closed?
- [ ] Does the signature react to the sound, and stop when the sound stops?
- [ ] Could you tell which synth it is from a thumbnail?
- [ ] Could a Donk user find everything without being told?

When a design breaks a rule and looks better for it, change the rule here and say why.
