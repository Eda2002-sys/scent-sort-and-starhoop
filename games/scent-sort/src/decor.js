// "Choose a style": every finished perfume lets the player restore one part of
// Maison Celeste, picking one of two looks. The choice is painted into the room
// behind every level (and the title), and can be changed later from Home.
// Notes: Homescapes and Gardenscapes let the player pick one of three styles for
// each area; Royal Match shows the room changing behind the levels.
export const DECOR = [
  { key: 'curtains', title: 'Curtains', who: 'Marin', options: [
    { id: 'rose', name: 'Rose velvet' },
    { id: 'linen', name: 'Sea linen' },
  ] },
  { key: 'plant', title: 'A plant for the sill', who: 'Fia', options: [
    { id: 'lemon', name: 'Lemon tree' },
    { id: 'orchid', name: 'White orchid' },
  ] },
  { key: 'wall', title: 'Wallpaper', who: 'Vito', options: [
    { id: 'damask', name: 'Rose damask' },
    { id: 'stripes', name: 'Seaside stripes' },
  ] },
  { key: 'lamp', title: 'Lights', who: 'Ambrose', options: [
    { id: 'chandelier', name: 'Crystal chandelier' },
    { id: 'lanterns', name: 'Paper lanterns' },
  ] },
  { key: 'sign', title: 'The window sign', who: 'Elodie', options: [
    { id: 'gold', name: 'Gold leaf' },
    { id: 'white', name: 'Hand painted' },
  ] },
];

export function initDecor(save) {
  save.decor = save.decor || {};
  return save.decor;
}

// Slots the player has earned: one per finished perfume.
export function openSlots(save) {
  return DECOR.slice(0, Math.min(save.perfumes, DECOR.length));
}
