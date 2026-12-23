// The shelf composition of each level: how many flacons stand on each tier, top
// tier first. Teaching levels stay calm and low; peaks get a dramatic shape (a
// diamond, an hourglass, three full tiers); chapter finales stand like a shop
// display. A spare flacon joins the shortest tier. The board keeps the shape only
// while the flacons stay at least 90% of the size the automatic layout would give,
// so small phones never trade tap size for looks.
export const SHELVES = [
  null, null, [2, 3], [3, 3], [3, 4], [3, 3], [4, 3], [4, 4], [2, 3, 4], [4, 5],
  [3, 3], [3, 4], [4, 4], [5, 4], [3, 3, 3], [4, 3], [3, 4, 3], [5, 5], [4, 3, 4], [3, 5, 3],
  [3, 3], [4, 3], [4, 4], [3, 4, 3], [5, 5], [4, 5], [4, 3, 4], [3, 5, 3], [4, 4, 4], [3, 4, 5],
  [3, 3], [3, 4], [4, 4], [5, 5], [3, 4, 3], [4, 5], [3, 5, 3], [3, 4, 5], [4, 4, 4], [4, 4, 4],
  [3, 3, 3], [4, 3, 4], [3, 5, 3], [4, 4, 4], [3, 4, 5], [4, 3, 4], [4, 4, 4], [4, 5, 4], [4, 5, 4], [4, 5, 4],
];
