export const places = [
  {
    name: "The Watchtower",
    short: "Watchtower",
    glyph: "✦",
    projects: [0, 1, 5],
    note: "Some ideas need a good lookout.",
    x: -9,
    y: 0,
    z: 0,
    color: "#d96b4b",
  },
  {
    name: "The Paper Library",
    short: "Library",
    glyph: "▤",
    projects: [2, 3, 6],
    note: "For questions that lead to other questions.",
    x: -3,
    y: 0.35,
    z: 9,
    color: "#d69a39",
  },
  {
    name: "The Dream Studio",
    short: "Studio",
    glyph: "✿",
    projects: [7, 8, 12],
    note: "A very serious place to be a little silly.",
    x: 7,
    y: 0.1,
    z: 6,
    color: "#9b72a2",
  },
  {
    name: "The Forecast Garden",
    short: "Garden",
    glyph: "❋",
    projects: [4, 11, 14],
    note: "Take the scenic route. See what grows.",
    x: 9,
    y: 0.8,
    z: -4,
    color: "#3e8270",
  },
  {
    name: "The Number Mill",
    short: "Mill",
    glyph: "✳",
    projects: [9, 10, 13],
    note: "A little wind. A few numbers. Something useful.",
    x: -2,
    y: 1.1,
    z: -9,
    color: "#57849b",
  },
] as const;

export function placeForProject(index: number) {
  return places.findIndex((p) =>
    (p.projects as readonly number[]).includes(index),
  );
}
