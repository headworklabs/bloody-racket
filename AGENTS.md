# Working on Bloody Racket

For Claude, and any other agent working in this repo. This page says where things live and what not to break. The detail is in the files it points to.

## What to read, and when

| Before you | Read |
|---|---|
| Build, test or change a synth | That synth's own `README.md` |
| Start a synth, engine, Type or lab | [What we make](docs/what-we-make.md): whether it deserves to exist |
| Touch anything you can see or click | [House rules](docs/house-rules.md): how every synth looks, behaves and talks |
| Build Harm's interface | [Harm's build brief](harm/design/brief.md), and the design beside it |

## One home for everything

| What | Where |
|---|---|
| What a sound does now | The code. If anything else disagrees, the code wins |
| Why it's like that, and what was tried and dropped | The synth's **notepad**: a Markdown doc in the Claude project "Music Production", not in this repo |
| What James thinks of a sound | Votes in the lab, then written into the notepad after each round |
| What players need to know | `<synth>/guide/guide.md` |

Don't copy any of these into another. Code comments explain tricky code, not taste. If you can't reach the notepads, don't guess at a reason: say so, and put your own reasons in the commit message.

## Never

- **Change a signed-off sound.** Run the synth's identity test (`golden.py`, or `same.js` for Harm) before and after touching its engine. New ideas get a new version.
- **Edit a batch of sounds people have voted on.**
- **Add a scientific display.** No envelope, LFO or filter graphs, unless James asks for one.
- **Treat hearing as voting.** Only an explicit Keep or Bin counts.
- **Put private notes or James's offhand remarks here.** This repo is public.

## Notepads

Five parts, in this order: status and next, engines and Types, why it's like that, parked and dropped, scrapbook. The scrapbook is allowed to be a mess.

A Type gets a "why" only if it was researched, reworked or argued over. Say what it does, why, what was dropped, and who decided: James, research, or Claude's guess.

## Guides

Short, fun and straight to the point. They go onto the website as they are.

- 500 words at most for a whole synth. If it's longer, cut it.
- Write an engine's part once it's signed off, not before.
- What it does, one good reason why, one thing to try. No parameter tables, no history.
- Screenshots come from the real page, by script (`guide/shots.py`).

## Labs

- Make sounds in a worker, never on the page's own thread.
- Never animate anything with an SVG filter on it.
- Test in Safari's engine as well as Chrome.
- The synth at the top wears the real look and layout, even where something isn't built yet. The page says what's missing.
- Never rename what a browser or database has stored, or votes and presets are lost. Harm's still say `pinch`.
- The beat and its Play button go at the bottom.
