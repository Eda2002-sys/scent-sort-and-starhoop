# Signature Recipes

Switched off by default. Open it with `?flags=recipes:1` or `?flags=all:1`; it brings the Atelier along.

The player picks one of their own Atelier perfumes and makes it at the sorting table. Its three ingredients are colors on the board and the only thing the crystal flacon asks for. The finished bottle gets a seal, stands in the shop window and is pressed into the Scent Album.

## How it works

1. **Where.** Home, Perfumes, Perfume Atelier, then "Signature Recipes"; or "Make it at the sorting table" on a perfume. It opens after Level 10 (which teaches the crystal flacon) with one own perfume.
2. **A recipe** is the doses of the flacon, base first (`BHHT`: one base, two heart, one top), and the shape of the board. The perfume fills it in, so 12 recipes work with every perfume.
3. **The board** uses the existing engine: the recipe flacon rule, frosted glass, wax seals and grand bottles. Other Atelier ingredients fill the rest of the shelf, first those that share an accord with the perfume.
4. **Finish.** The liquids rise out of the bottles, fill the player's flacon in layers, blend into its own tint, and the cap, label and seal go on. About three seconds, a tap skips it, reduced motion shows the finished bottle at once.

| Tier | Recipes | Board | Solution, measured |
|---|---|---|---|
| Light mist | First Drops, Soft Veil, Open Window, Evening Wear | 4 to 5 ingredients, 2 empty bottles | 13 to 24 pours |
| Eau de parfum | Morning Fog (frost), Garden Party, Sealed Letter (seal), Grand Flacon (capacity 5) | 5 to 6 ingredients, 1 to 2 empty | 19 to 30 pours |
| Extrait | Behind Glass (frost), Full Cabinet, Two Seals, Celeste's Reserve (capacity 5) | 6 to 7 ingredients, 1 to 2 empty | 23 to 35 pours |

Two different recipes of a tier open the next one. A recipe with a twist waits until the story has taught it. (Pours: all 125 possible perfumes with every recipe, 1500 boards, none refused. `node tools/recipes-all.mjs` builds them all.)

## A board only opens with a proof

`recipes.js build()` deals from a seed made of the perfume and the recipe, so the same pair always gives the same board. `verify()` then counts every liquid, runs the solver, and plays its solution back through the engine pour by pour, with no spare bottle. A deal that fails is thrown away and the next seed is tried. A perfume or recipe that breaks a rule is refused with a reason: a missing or repeated note, too many doses, or two notes that look too much alike.

## Colors

The drawings of the 15 ingredients share many browns and golds, so on the board each has its own liquid color (`LIQUID`). `CLASH` lists the pairs that are still close; both are never on one board. Every layer also carries the mark of its ingredient, whatever the settings say, and the page shows the same mark next to the ingredient. `python3 tools/palette-check.py recipes` measures it.

## Save

The result is kept on the perfume itself: `atelier.creations[].sig = { r1: 3 }` (recipe and best stars). There is no second inventory. `save.recipes.met` only remembers that the page was seen. Old saves need nothing, damaged marks are dropped and the perfume stays. No petals, bottles or hints are paid, so nothing can be collected twice; playing again can only improve the stars. The story level that was open stays as it was.

## Keyboard

The board can be played without a pointer: arrows choose a bottle, Enter or Space takes and pours, Escape puts it back, and the contents are read out. This works for every board of the game.

## Checks

`node --test test/recipes.test.js` for the rules. `node tools/browser/recipes.mjs 390 844 1 12` from the repository root plays recipes in Chrome; `keys`, `reduced` and `look` as the last argument play by keyboard, without motion, or only open and leave every board.
