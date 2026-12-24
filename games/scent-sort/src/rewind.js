// Rewind to the last finishable point (research round, 13 Dec 2026).
// Players read a lost blend as "built to make me pay" when the game gives no way
// back (the second most common complaint in sort reviews read on 13 Dec; Eda's
// Magic Sort L29: "suddenly failed without understanding"). After a dead end the
// solver walks back through the undo history and finds how many pours back the
// blend can still be finished, so the card can say exactly how far to undo.
//
// history: the board's undo snapshots, oldest first ({ tubes, hidden }).
// Returns the number of undos needed (1 = the last pour), or null when no
// finishable point is found within `max` steps. It never walks back past a spare
// flacon the player added (the snapshot count of flacons changes there), so a
// rewind never takes away a flacon the player paid for.
export function stepsToSafe(history, current, rules, solve, { max = 12, limit = 40000 } = {}) {
  const width = current.length;
  for (let k = 1; k <= Math.min(max, history.length); k++) {
    const snap = history[history.length - k];
    if (snap.tubes.length !== width) return null;
    const res = solve(snap.tubes, { rules: { ...rules, hidden: snap.hidden }, limit });
    if (res.solvable) return k;
  }
  return null;
}
