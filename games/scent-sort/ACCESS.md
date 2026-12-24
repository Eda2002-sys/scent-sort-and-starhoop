# Seeing, hearing and feeling the board

What the bottles, sounds and settings do so that nobody needs to tell two colors apart.

## Marks

Every essence has a small picture of its own (`src/marks.js`): a rose, a drop of amber, a fig leaf, a citrus slice, waves for sea salt. The same mark is on

- every layer of liquid, also behind frosted glass, next to the question mark
- the layers a recipe flacon still waits for
- the wax seal: it is stamped with the essence that opens it
- the tag of a finished bottle, the row of essences under the title, a neighbor's order, the level's note and the notebook

Light liquids carry a dark mark and dark liquids a light one (contrast at least 2.7 to 1, plus an outline in the opposite tone; `test/marks.test.js`). Marks are on by default since this pass. Older saves had them off as the old default, so they are switched on once; after that the player's choice stays.

## Shapes

- **Recipe flacon:** cut crystal with straight shoulders. All other bottles are round.
- **Stopper:** a bud for floral, a drop for fresh, a ball for warm, a block for woody essences.
- **Sealed bottle:** wax on the mouth and a ribbon.

## High contrast

A setting, off by default. Dark glass, a white outline with a dark edge, dark lines between layers, larger marks, solid message boxes.

## Movement

Liquid settles with two or three small swings after a pour. A stopper falls, sits down and clicks, then the glass rings and one band of light crosses the bottle. This replaced the white flash. None of it makes a pour longer, and with reduced motion the liquid stays level and nothing sweeps.

## Sound and vibration

Loudness was measured offline per effect (0.4 s window). The "not here" knock had almost all its energy at 150 Hz, which a phone speaker cannot play; it now has two short parts at 330 to 430 Hz. Taps and cards were raised, the spare bottle lowered. Vibration has its own switch, shown only where the browser can vibrate. All of it goes through `buzz()` in `src/main.js`.

## Checks

`node tools/browser/looks.mjs <folder> <name> 390 844` takes the same pictures of any version of the game. `CVD=deuteranopia` paints them as a color-blind player sees them, `CONTRAST=1` switches the setting on. `AUDIT=1` in front of any browser script also prints text that is small, pale or cut.
