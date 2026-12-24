// When Scent Sort asks for attention. One file to change, checked by test/pacing.test.js.
export const PACE = {
  promoted: 2, // tiles and tabs that glow at the same time
  gap: 3, // wins between two new activities that introduce themselves with a card
};
// A feature in development that opens near an older event moves that event, so both get room.
// A player who already met the event keeps it.
export const MOVES = { atelier: { touch: 9 }, stories: { race: 24 } };
// Which waiting thing glows first: what is about to be missed today, then what was earned.
export const RANK = ['order', 'daily', 'post', 'drop', 'shelf'];

export function schedule(opens, flagOn) {
  const out = { ...opens };
  for (const [flag, moves] of Object.entries(MOVES)) if (flagOn(flag)) Object.assign(out, moves);
  return out;
}
// ready: ids that have something waiting. Returns the ones allowed to glow.
export const promote = (ready) => RANK.filter((id) => ready.includes(id)).slice(0, PACE.promoted);
