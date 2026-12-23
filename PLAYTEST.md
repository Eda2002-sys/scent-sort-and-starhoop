# Scent Sort and Starhoop: playtest with 8 to 12 people

**Why:** to learn which parts of the game deserve more work. Scripts already look for broken screens and frozen buttons. They cannot say whether the game is understood or enjoyed, so nothing they produce is ever reported as a player result.

**Who:** people who play mobile games at least once a week, on their own phone, sound on. Mix: half play this kind of game often, half rarely. At least two small phones. Nobody who has seen the game being made.

**Consent:** say that notes stay on their phone, that you watch and write, and that they can stop at any time. Write P1, P2 and so on, never a name. Recording the screen needs their yes.

## The session, 30 minutes

One person plays one game. Half the people get the page as it is, half get `?flags=all:1`. Write down who got which.

| Minutes | What happens | Write down |
|---|---|---|
| 0 to 2 | Open the page in a new tab with no save. Say only: "Play as you would at home. Say what you think." | First tap, first confusion |
| 2 to 15 | They play. Do not help. If stuck for two minutes, ask "What do you think it wants?" | Every sigh, laugh, wrong tap, and the words they use |
| 15 to 22 | "Is there anything here besides the next level?" | Found it alone? Finished it? |
| 22 to 28 | Questions below | Their exact words |
| 28 to 30 | Open the page with `?report`, press **Save summary** and send the file to yourself. | File name: P1, P2 ... |

**Next day:** they play again when they feel like it, without a reminder. Two days later ask: "Did you open it? What made you, or what stopped you?" Then save the summary once more.

## Questions

1. What are you trying to do here?
2. When did you feel clever? When did it feel like luck?
3. What does this do? (Point at each button on Home.)
4. Scent Sort: who are these people? What is happening in Rose Bay?
5. Starhoop: why did that comet miss? What would you change?
6. Would you open it tomorrow? For what? If for nothing, say nothing.

## How to read it

| If | Then |
|---|---|
| 3 or more stop before their third win | Fix the opening before anything else |
| 3 or more blame luck for the same level | Look at that level |
| 6 or more find an activity alone and 4 finish it | It earns the next round of work |
| 2 or fewer open an activity | Keep it off, build nothing more on it |

Count people, not percentages: "6 of 9", never "67%". Ten people show problems and reasons. They cannot show retention, revenue or which of two variants wins.


## What the notes keep

Both games keep play notes in the player's own browser and send them nowhere (`games/shared/journey.js`). The person can stop or delete them on the report page.

| Number | Meaning |
|---|---|
| Visit | Play with less than 30 minutes away. A reload is the same visit |
| Minutes on screen | Only while the page is visible |
| First win after | From opening the page to the first level won: the first real achievement |
| First visit completed | Three wins in the first visit |
| Tutorial | Finished, or left (started and never won level 1) |
| Left | A level that was started and neither won nor failed |
| Activity seen, opened, finished, left early | Seen counts once for each page opened |
| Last thing in each visit | Where the person stopped |

Technical checks: `node tools/browser/devices.mjs scent-sort` opens the game on twelve screens, `node tools/browser/journey.mjs scent-sort` checks these notes, no connection, a visit cut short and a return a day later. Use `starhoop` for the other game.
